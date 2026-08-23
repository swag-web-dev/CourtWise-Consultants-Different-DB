const router      = require('express').Router()
const db          = require('../db')
const requireAuth = require('../middleware/auth')

function isSuperAdmin(req) {
  return req.admin?.role === 'super'
}

function isFullAdmin(req) {
  if (isSuperAdmin(req)) return true
  const perms = (req.admin?.permissions || '').split(',')
  return ['forms', 'page_editor', 'accounts'].every(p => perms.includes(p))
}

// GET — visibility rules:
//   Super admin → all non-deleted tags
//   Everyone else → global (is_personal=0) + own personal tags
router.get('/', requireAuth, async (req, res) => {
  try {
    let rows
    if (isSuperAdmin(req)) {
      ;[rows] = await db.query('SELECT * FROM cms_tags WHERE deleted = 0 ORDER BY created_at ASC')
    } else {
      ;[rows] = await db.query(
        'SELECT * FROM cms_tags WHERE deleted = 0 AND (is_personal = 0 OR created_by = $1) ORDER BY created_at ASC',
        [req.admin.username]
      )
    }
    res.json(rows)
  } catch { res.status(500).json({ error: 'Failed to fetch tags' }) }
})

// POST create tag
router.post('/', requireAuth, async (req, res) => {
  const { name, color, is_personal, hidden } = req.body
  if (!name?.trim()) return res.status(400).json({ error: 'Name required' })
  const personal    = isFullAdmin(req) ? (is_personal ? 1 : 0) : 1
  const hiddenValue = hidden ? 1 : 0
  try {
    const [rows] = await db.query(
      'INSERT INTO cms_tags (name, color, hidden, created_by, is_personal) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [name.trim(), color || '#C78A35', hiddenValue, req.admin.username, personal]
    )
    res.json({ id: rows[0].id, name: name.trim(), color: color || '#C78A35', hidden: hiddenValue, created_by: req.admin.username, is_personal: personal })
  } catch { res.status(500).json({ error: 'Failed to create tag' }) }
})

// PATCH update tag
router.patch('/:id', requireAuth, async (req, res) => {
  const { name, color, hidden, is_personal } = req.body
  if (!name?.trim()) return res.status(400).json({ error: 'Name required' })
  try {
    const [tagRows] = await db.query('SELECT created_by, is_personal FROM cms_tags WHERE id = $1', [req.params.id])
    if (!tagRows[0]) return res.status(404).json({ error: 'Tag not found' })

    const super_admin = isSuperAdmin(req)
    const full_admin  = isFullAdmin(req)

    if (!super_admin && tagRows[0].created_by !== req.admin.username) {
      return res.status(403).json({ error: 'Cannot edit this tag' })
    }

    const newPersonal = (super_admin || full_admin) ? (is_personal ? 1 : 0) : tagRows[0].is_personal
    const newHidden   = hidden ? 1 : 0

    await db.query(
      'UPDATE cms_tags SET name = $1, color = $2, hidden = $3, is_personal = $4 WHERE id = $5',
      [name.trim(), color || '#C78A35', newHidden, newPersonal, req.params.id]
    )
    res.json({ ok: true })
  } catch { res.status(500).json({ error: 'Failed to update tag' }) }
})

// DELETE — soft delete, full admins and super admin only
router.delete('/:id', requireAuth, async (req, res) => {
  if (!isFullAdmin(req)) return res.status(403).json({ error: 'Only admins can delete tags' })
  try {
    await db.query('UPDATE cms_tags SET deleted = 1 WHERE id = $1', [req.params.id])
    res.json({ ok: true })
  } catch { res.status(500).json({ error: 'Failed to delete tag' }) }
})

// POST assign tag to submission
router.post('/:tagId/assign/:subId', requireAuth, async (req, res) => {
  try {
    await db.query(
      'INSERT INTO submission_tags (submission_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.params.subId, req.params.tagId]
    )
    res.json({ ok: true })
  } catch { res.status(500).json({ error: 'Failed to assign tag' }) }
})

// DELETE remove tag from submission
router.delete('/:tagId/assign/:subId', requireAuth, async (req, res) => {
  try {
    await db.query(
      'DELETE FROM submission_tags WHERE submission_id = $1 AND tag_id = $2',
      [req.params.subId, req.params.tagId]
    )
    res.json({ ok: true })
  } catch { res.status(500).json({ error: 'Failed to remove tag' }) }
})

module.exports = router
