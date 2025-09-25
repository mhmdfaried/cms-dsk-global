// author.js (Routes)
const express = require("express");
const router = express.Router();
const path = require("path");
const multer = require("multer");
const fs = require("fs");
const bcrypt = require('bcryptjs');

// Middleware untuk memeriksa role author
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

// Middleware default route author => redirect ke /author/dashboard
router.get('/', roleMiddleware('author'), (req, res) => {
  // misalnya redirect
  res.redirect('/author/article');
});

/* -------------------------
 * ARTICLE
 ------------------------- */

// Halaman menampilkan semua article
router.get("/article", roleMiddleware("author"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM article ORDER BY id DESC");
    res.render("author/article", {
      page: "article",
      title: "author Article",
      user: req.session.user,
      articles: rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// Konfigurasi diskStorage untuk upload image article
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, '../public/uploads/articles');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  },
});
const upload = multer({ storage: storage });

// Handle form create article (POST)
router.post("/article", 
  roleMiddleware("author"), 
  upload.single("articleImage"), 
  async (req, res) => {
    try {
      const { title, content, author, category, tags } = req.body;
      
      let imagePath = null;
      if (req.file) {
        imagePath = `uploads/articles/${req.file.filename}`;
      }

      const sql = `
        INSERT INTO article (title, content, author, category, tags, image_path) 
        VALUES (?, ?, ?, ?, ?, ?)
      `;
      await db.query(sql, [title, content, author, category, tags, imagePath]);
      res.redirect("/author/article");
    } catch (error) {
      console.error(error);
      res.status(500).send("Internal Server Error");
    }
  }
);

// Halaman edit article
router.get("/article/:id/edit", roleMiddleware("author"), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query("SELECT * FROM article WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Article not found");
    }
    res.render("author/editArticle", {
      page: "article",
      title: "Edit Article",
      user: req.session.user,
      article: rows[0]
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// Lihat detail article
router.get("/article/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query("SELECT * FROM article WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Article not found");
    }
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// Proses update article (PUT)
router.put("/article/:id", 
  roleMiddleware("author"), 
  upload.single("articleImage"), 
  async (req, res) => {
    try {
      const { id } = req.params;
      const { title, content, author, category, tags } = req.body;

      const [oldRows] = await db.query("SELECT * FROM article WHERE id = ?", [id]);
      if (oldRows.length === 0) {
        return res.status(404).send("Article not found");
      }
      const oldData = oldRows[0];

      let imagePath = oldData.image_path;
      if (req.file) {
        imagePath = `uploads/articles/${req.file.filename}`;
        // Opsional: hapus file lama
        // if (oldData.image_path) {
        //   fs.unlinkSync(`public/${oldData.image_path}`);
        // }
      }

      const sql = `
        UPDATE article 
        SET title = ?, content = ?, author = ?, category = ?, tags = ?, image_path = ?
        WHERE id = ?
      `;
      await db.query(sql, [title, content, author, category, tags, imagePath, id]);
      
      res.redirect("/author/article");
    } catch (error) {
      console.error(error);
      res.status(500).send("Internal Server Error");
    }
  }
);

// Proses delete article (DELETE)
router.delete("/article/:id", roleMiddleware("author"), async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM article WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Article not found");
    }
    const article = rows[0];

    // Hapus dari DB
    await db.query("DELETE FROM article WHERE id = ?", [id]);

    // Hapus file fisik
    if (article.image_path) {
      const filePath = path.join(__dirname, "..", "public", article.image_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    res.redirect("/author/article");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});


/* -------------------------
 * EBOOK MANAGEMENT
 ------------------------- */

// READ (GET all ebooks)
router.get("/ebook", roleMiddleware("author"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM ebooks ORDER BY id DESC");
    res.render("author/ebook", {
      page: "ebook",
      title: "author Ebook",
      user: req.session.user,
      ebooks: rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE (POST new ebook)
router.post("/ebook", roleMiddleware("author"), async (req, res) => {
  try {
    const { title, slug, file_url } = req.body;

    const sql = `
      INSERT INTO ebooks (title, slug, file_url)
      VALUES (?, ?, ?)
    `;
    await db.query(sql, [title, slug, file_url]);
    res.redirect("/author/ebook");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// GET detail ebook by ID
router.get("/ebook/:id", roleMiddleware("author"), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query("SELECT * FROM ebooks WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Ebook not found");
    }
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// UPDATE ebook (PUT)
router.put("/ebook/:id", roleMiddleware("author"), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, slug, file_url } = req.body;

    const sql = `
      UPDATE ebooks
      SET
        title = ?,
        slug = ?,
        file_url = ?
      WHERE id = ?
    `;
    await db.query(sql, [title, slug, file_url, id]);
    res.redirect("/author/ebook");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE ebook
router.delete("/ebook/:id", roleMiddleware("author"), async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM ebooks WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Ebook not found");
    }

    await db.query("DELETE FROM ebooks WHERE id = ?", [id]);
    res.redirect("/author/ebook");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

module.exports = router;
