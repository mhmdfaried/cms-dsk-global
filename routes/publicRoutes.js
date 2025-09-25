// publicRoutes.js (Routes)
const express = require("express");
const router = express.Router();

// Middleware untuk memeriksa role superadmin
const db = require("../config/database");

router.get('/download-ebook/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    // 1) Cari data ebook di tabel ebooks
    const [rows] = await db.query('SELECT * FROM ebooks WHERE slug = ?', [slug]);

    if (rows.length === 0) {
      // Jika ebook tidak ditemukan
      return res.status(404).send('Ebook not found');
    }

    const ebook = rows[0];

    // 2) Render EJS yang menampilkan form.
    //    Kirim data ebook agar form tahu judul/slug yang sedang diakses.
    res.render('downloadForm', { ebook });
  } catch (error) {
    console.error(error);
    return res.status(500).send('Server Error');
  }
});

/**
 * POST /download-ebook/:slug
 * Menerima data form (name, email, company), lalu redirect user ke file_url 
 * atau memaksimalkan link GDrive.
 */
router.post('/download-ebook/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const { name, email, company } = req.body;  // Tambahkan field lain jika perlu

    // 1) Cari ebook
    const [rows] = await db.query('SELECT * FROM ebooks WHERE slug = ?', [slug]);
    if (rows.length === 0) {
      return res.status(404).send('Ebook not found');
    }
    const ebook = rows[0];

    // 2) Simpan data user ke user_downloads (opsional, untuk tracking)
    await db.query(
      'INSERT INTO user_downloads (ebook_id, name, email, company) VALUES (?, ?, ?, ?)',
      [ebook.id, name, email, company]
    );

    // 3) Redirect ke ebook.file_url (link GDrive atau hosting lain).
    //    User akan melihat PDF di tab baru (atau didownload, tergantung link).
    return res.redirect(ebook.file_url);

    // Catatan: Jika Anda ingin "memaksa" download, Anda perlu link GDrive yang 
    // "direct download" (bukan view). Format "uc?export=download&id=..." 
    // atau hosting lain yang mendukung `Content-Disposition: attachment`.
    
  } catch (error) {
    console.error(error);
    return res.status(500).send('Server Error');
  }
});

module.exports = router;
