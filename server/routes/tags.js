const router      = require('express').Router()
const db          = require('../db')
const requireAuth = require('../middleware/auth')

// Auto-create tables
db.query(`
  CREATE TABLE IF NOT EXISTS cms_tags (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    color       VARCHAR(7)   NOT NULL DEFAULT '#C78A35',
    hidden      TINYINT(1)   NOT NULL DEFAULT 0,
    deleted     TINYINT(1)   NOT NULL DEFAULT 0,
    created_by  VARCHAR(100) NOT NULL DEFAULT '',
    is_personal TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
  )
`).catch(err => console.error('cms_tags init:', err))

db.query(`ALTER TABLE cms_tags ADD COLUMN hidden      TINYINT(1)   NOT NULL DEFAULT 0`).catch(() => {})
db.query(`ALTER TABLE cms_tags ADD COLUMN deleted     TINYINT(1)   NOT NULL DEFAULT 0`).catch(() => {})
db.query(`ALTER TABLE cms_tags ADD COLUMN created_by  VARCHAR(100) NOT NULL DEFAULT ''`).catch(() => {})
db.query(`ALTER TABLE cms_tags ADD COLUMN is_personal TINYINT(1)   NOT NULL DEFAULT 0`).catch(() => {})

db.query(`
  CREATE TABLE IF NOT EXISTS submission_tags (
    submission_id INT NOT NULL,
    tag_id        INT NOT NULL,
    PRIMARY KEY (submission_id, tag_id),
    FOREIGN KEY (submission_id) REFERENCES contact_submissions(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id)        REFERENCES cms_tags(id)            ON DELETE CASCADE
  )
`).catch(err => console.error('submission_tags init:', err))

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
        'SELECT * FROM cms_tags WHERE deleted = 0 AND (is_personal = 0 OR created_by = ?) ORDER BY created_at ASC',
        [req.admin.username]
      )
    }
    res.json(rows)
  } catch { res.status(500).json({ error: 'Failed to fetch tags' }) }
})

// POST create tag
//   Non-admins: always personal
//   Admins: global by default (can be set personal at creation)
router.post('/', requireAuth, async (req, res) => {
  const { name, color, is_personal, hidden } = req.body
  if (!name?.trim()) return res.status(400).json({ error: 'Name required' })
  const personal    = isFullAdmin(req) ? (is_personal ? 1 : 0) : 1
  const hiddenValue = hidden ? 1 : 0
  try {
    const [result] = await db.query(
      'INSERT INTO cms_tags (name, color, hidden, created_by, is_personal) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), color || '#C78A35', hiddenValue, req.admin.username, personal]
    )
    res.json({ id: result.insertId, name: name.trim(), color: color || '#C78A35', hidden: hiddenValue, created_by: req.admin.username, is_personal: personal })
  } catch { res.status(500).json({ error: 'Failed to create tag' }) }
})

// PATCH update tag
//   Super admin: can edit anything
//   Creator: can edit their own tags; full admins can toggle is_personal; hidden only applies to personal tags
//   Others: 403
router.patch('/:id', requireAuth, async (req, res) => {
  const { name, color, hidden, is_personal } = req.body
  if (!name?.trim()) return res.status(400).json({ error: 'Name required' })
  try {
    const [tagRows] = await db.query('SELECT created_by, is_personal FROM cms_tags WHERE id = ?', [req.params.id])
    if (!tagRows[0]) return res.status(404).json({ error: 'Tag not found' })

    const super_admin = isSuperAdmin(req)
    const full_admin  = isFullAdmin(req)

    if (!super_admin && tagRows[0].created_by !== req.admin.username) {
      return res.status(403).json({ error: 'Cannot edit this tag' })
    }

    // is_personal: full admin or super admin can change
    const newPersonal = (super_admin || full_admin) ? (is_personal ? 1 : 0) : tagRows[0].is_personal
    // hidden: independent of personal — creator or super admin can hide from sidebar dropdown
    const newHidden   = hidden ? 1 : 0

    await db.query(
      'UPDATE cms_tags SET name = ?, color = ?, hidden = ?, is_personal = ? WHERE id = ?',
      [name.trim(), color || '#C78A35', newHidden, newPersonal, req.params.id]
    )
    res.json({ ok: true })
  } catch { res.status(500).json({ error: 'Failed to update tag' }) }
})

// DELETE — full admins and super admin only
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
    await db.query('INSERT IGNORE INTO submission_tags (submission_id, tag_id) VALUES (?, ?)', [req.params.subId, req.params.tagId])
    res.json({ ok: true })
  } catch { res.status(500).json({ error: 'Failed to assign tag' }) }
})

// DELETE remove tag from submission
router.delete('/:tagId/assign/:subId', requireAuth, async (req, res) => {
  try {
    await db.query('DELETE FROM submission_tags WHERE submission_id = ? AND tag_id = ?', [req.params.subId, req.params.tagId])
    res.json({ ok: true })
  } catch { res.status(500).json({ error: 'Failed to remove tag' }) }
})

module.exports = router
