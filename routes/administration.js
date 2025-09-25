// administration.js (Routes)
const express = require("express");
const router = express.Router();
const path = require("path");
const multer = require("multer");
const fs = require("fs");
const bcrypt = require('bcryptjs');

// Middleware untuk memeriksa role administration
const roleMiddleware = require("../middleware/roleMiddleware");
const db = require("../config/database");

// ----------
// FUNGSI HELPER untuk menentukan kelas badge
function getBadgeClass(type) {
  switch(type.toLowerCase()) {
    case 'proposal':
      return 'info';
    case 'engagement_letter':
      return 'success';
    case 'article':
      return 'primary';
    case 'course':
      return 'warning';
    case 'participants_course':
      return 'dark';       // contoh
    case 'user_account':
      return 'secondary';  // contoh
    case 'inhouse_training':
      return 'info';       // contoh
    case 'ebooks':
      return 'primary';    // contoh
    case 'user_download':
      return 'dark';       // contoh
    default:
      return 'secondary';
  }
}

// Middleware default route administration => redirect ke /administration/dashboard
router.get('/', roleMiddleware('administration'), (req, res) => {
  // misalnya redirect
  res.redirect('/administration/dashboard');
});

// ---------------------------
// HALAMAN DASHBOARD SUPERADMIN
// ---------------------------
router.get("/dashboard", roleMiddleware("administration"), async (req, res) => {
  try {
    // Tambahkan header cache control
    res.header('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.header('Expires', '-1');
    res.header('Pragma', 'no-cache');
    
    // Periksa session
    if (!req.session.user) {
      return res.redirect('/login');
    }

    // Ambil jumlah data dari tabel2 yang dibutuhkan
    const [proposalRows] = await db.query("SELECT COUNT(*) as count FROM proposal");
    const [engagementLetterRows] = await db.query("SELECT COUNT(*) as count FROM engagement_letter");

    // Ambil aktivitas terbaru (limit 10) dari semua entitas
    const [activities] = await db.query(`
      SELECT date, subject, type
      FROM (
        SELECT created_at AS date, title AS subject, 'article' AS type
        FROM article
        UNION ALL
        SELECT created_at AS date, course_name AS subject, 'course' AS type
        FROM course
        UNION ALL
        SELECT created_at AS date, name AS subject, 'participants_course' AS type
        FROM participants_course
        UNION ALL
        SELECT created_at AS date, email AS subject, 'user_account' AS type
        FROM users
        UNION ALL
        SELECT created_at AS date, topicTraining AS subject, 'inhouse_training' AS type
        FROM inhouse_training
        UNION ALL
        SELECT created_at AS date, title AS subject, 'ebooks' AS type
        FROM ebooks
        UNION ALL
        SELECT created_at AS date, CONCAT('Downloaded E-Book ID: ', ebook_id) AS subject, 'user_download' AS type
        FROM user_downloads
      ) AS combined
      ORDER BY date DESC
      LIMIT 10
    `);

    // Tambahkan badgeClass pada setiap aktivitas
    const activitiesWithBadge = activities.map(activity => ({
      ...activity,
      badgeClass: getBadgeClass(activity.type)
    }));

    // Render dashboard.ejs dengan data
    res.render("administration/dashboard", {
      page: "dashboard",
      title: "administration Dashboard",
      user: req.session.user,
      proposalsCount: proposalRows[0].count,
      engagementLettersCount: engagementLetterRows[0].count,
      activities: activitiesWithBadge
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  } 
});

// API endpoint untuk mendapatkan jumlah data (dashboard counts)
router.get("/api/dashboard/counts", roleMiddleware("administration"), async (req, res) => {
  try {
    // Query untuk mendapatkan jumlah setiap entitas
    const [proposalRows] = await db.query("SELECT COUNT(*) as count FROM proposal");
    const [engagementLetterRows] = await db.query("SELECT COUNT(*) as count FROM engagement_letter");

    res.json({
      proposalCount: proposalRows[0].count,
      engagementLetterCount: engagementLetterRows[0].count,
    });
  } catch (error) {
    console.error("Error fetching counts:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// API endpoint untuk mendapatkan aktivitas CMS terbaru (semua entitas)
router.get("/api/dashboard/activities", roleMiddleware("administration"), async (req, res) => {
  try {
    // Ambil 10 aktivitas terbaru dari semua entitas
    const [activities] = await db.query(`
      SELECT date, subject, type
      FROM (
        SELECT created_at AS date, company_name AS subject, 'proposal' AS type
        FROM proposal
        UNION ALL
        SELECT created_at AS date, company_name AS subject, 'engagement_letter' AS type
        FROM engagement_letter
        UNION ALL
      ) AS combined
      ORDER BY date DESC
      LIMIT 10
    `);

    // Tambahkan badgeClass pada setiap aktivitas
    const activitiesWithBadge = activities.map(activity => ({
      ...activity,
      badgeClass: getBadgeClass(activity.type)
    }));

    res.json(activitiesWithBadge);
  } catch (error) {
    console.error("Error fetching activities:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});


/* -------------------------
 * PROPOSAL
 ------------------------- */

// GET all proposals
router.get("/proposal", roleMiddleware("administration"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM proposal ORDER BY id DESC");
    res.render("administration/proposal", {
      page: "proposal",
      title: "Superadmin Proposal",
      user: req.session.user,
      proposals: rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE proposal (POST)
router.post("/proposal", roleMiddleware("administration"), async (req, res) => {
  try {
    const {
      company_name,
      name,
      phone_number,
      email,
      company_address,
      purpose_fee,
      agreed_fee,
      period,
      service,
      other_service, // Untuk opsi "Others"
      notes
    } = req.body;

    // Jika service adalah 'Others', gunakan 'other_service'
    const finalService = service === 'Others' ? other_service : service;

    const sql = `
      INSERT INTO proposal (
        company_name, name, phone_number, email, company_address, 
        purpose_fee, agreed_fee, period, service, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await db.query(sql, [
      company_name,
      name,
      phone_number,
      email,
      company_address,
      purpose_fee || 0,
      agreed_fee || 0,
      period,
      finalService,
      notes
    ]);

    res.redirect("/administration/proposal");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// GET detail proposal (untuk modal view/edit)
router.get("/proposal/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query("SELECT * FROM proposal WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Proposal not found");
    }
    res.json(rows[0]); // kirim data JSON ke front-end
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// UPDATE proposal (PUT)
router.put("/proposal/:id", roleMiddleware("administration"), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      company_name,
      name,
      phone_number,
      email,
      company_address,
      purpose_fee,
      agreed_fee,
      period,
      service,
      other_service, // Untuk opsi "Others"
      notes
    } = req.body;

    // Jika service adalah 'Others', gunakan 'other_service'
    const finalService = service === 'Others' ? other_service : service;

    const sql = `
      UPDATE proposal
      SET 
        company_name = ?, 
        name = ?, 
        phone_number = ?, 
        email = ?, 
        company_address = ?, 
        purpose_fee = ?, 
        agreed_fee = ?, 
        period = ?, 
        service = ?, 
        notes = ?
      WHERE id = ?
    `;
    await db.query(sql, [
      company_name,
      name,
      phone_number,
      email,
      company_address,
      purpose_fee || 0,
      agreed_fee || 0,
      period,
      finalService,
      notes,
      id
    ]);

    res.redirect("/administration/proposal");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE proposal
router.delete("/proposal/:id", roleMiddleware("administration"), async (req, res) => {
  try {
    const { id } = req.params;

    // Pastikan proposal ada
    const [rows] = await db.query("SELECT * FROM proposal WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Proposal not found");
    }

    await db.query("DELETE FROM proposal WHERE id = ?", [id]);
    res.redirect("/administration/proposal");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// ACCEPT proposal => Salin data ke engagement_letter
router.post("/proposal/:id/accept", roleMiddleware("administration"), async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Cek proposal
    const [rows] = await db.query("SELECT * FROM proposal WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Proposal not found");
    }
    const proposal = rows[0];

    // **Validasi**: Jika sudah diterima, jangan proses lagi
    if (proposal.is_accepted) {
      return res.status(400).send("Proposal sudah diterima.");
    }

    // 2. Masukkan data ke engagement_letter (gunakan agreed_fee)
    const insertSQL = `
      INSERT INTO engagement_letter 
      (
        proposal_id, company_name, name, phone_number, email, 
        company_address, agreed_fee, period, service
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await db.query(insertSQL, [
      proposal.id,
      proposal.company_name,
      proposal.name,
      proposal.phone_number,
      proposal.email,
      proposal.company_address,
      proposal.agreed_fee, // gunakan agreed_fee
      proposal.period,
      proposal.service
    ]);

    // 3. Update is_accepted
    const updateSQL = `
      UPDATE proposal
      SET is_accepted = 1
      WHERE id = ?
    `;
    await db.query(updateSQL, [id]);

    res.redirect("/administration/proposal");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});


/* -------------------------
 * ENGAGEMENT LETTER
 ------------------------- */

// GET all engagement letters
router.get("/engagementletter", roleMiddleware("administration"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM engagement_letter ORDER BY id DESC");
    res.render("administration/engagementletter", {
      page: "engagementletter",
      title: "Superadmin Engagement Letters",
      user: req.session.user,
      letters: rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE engagement_letter (POST) (Opsional)
router.post("/engagementletter", roleMiddleware("administration"), async (req, res) => {
  try {
    const {
      company_name, 
      name, 
      phone_number, 
      email, 
      company_address,
      agreed_fee, 
      period, 
      service
    } = req.body;

    const sql = `
      INSERT INTO engagement_letter (
        proposal_id, company_name, name, phone_number, email, 
        company_address, agreed_fee, period, service
      )
      VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await db.query(sql, [
      company_name, 
      name, 
      phone_number, 
      email, 
      company_address,
      agreed_fee || 0,
      period,
      service
    ]);

    res.redirect("/administration/engagementletter");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// GET detail letter
router.get("/engagementletter/:id", roleMiddleware("administration"), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query("SELECT * FROM engagement_letter WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Engagement Letter not found");
    }
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// UPDATE engagement_letter (PUT)
router.put("/engagementletter/:id", roleMiddleware("administration"), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      company_name,
      name,
      phone_number,
      email,
      company_address,
      agreed_fee, 
      period, 
      service
    } = req.body;

    const sql = `
      UPDATE engagement_letter
      SET
        company_name = ?, 
        name = ?, 
        phone_number = ?, 
        email = ?, 
        company_address = ?, 
        agreed_fee = ?, 
        period = ?, 
        service = ?
      WHERE id = ?
    `;
    await db.query(sql, [
      company_name,
      name,
      phone_number,
      email,
      company_address,
      agreed_fee || 0,
      period,
      service,
      id
    ]);

    res.redirect("/administration/engagementletter");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE engagement_letter
router.delete("/engagementletter/:id", roleMiddleware("administration"), async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Cek apakah engagement letter ada
    const [rows] = await db.query("SELECT * FROM engagement_letter WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Engagement Letter not found");
    }
    const letter = rows[0];

    // 2. Hapus engagement letter
    await db.query("DELETE FROM engagement_letter WHERE id = ?", [id]);

    // 3. Update is_accepted pada proposal terkait menjadi 0
    if (letter.proposal_id) {
      await db.query("UPDATE proposal SET is_accepted = 0 WHERE id = ?", [letter.proposal_id]);
    }

    res.redirect("/administration/engagementletter");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});


module.exports = router;
