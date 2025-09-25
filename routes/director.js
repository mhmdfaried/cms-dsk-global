// director.js (Routes)
const express = require("express");
const router = express.Router();
const path = require("path");
const multer = require("multer");
const fs = require("fs");
const bcrypt = require('bcryptjs');

// Middleware untuk memeriksa role director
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

// Middleware default route director => redirect ke /director/dashboard
router.get('/', roleMiddleware('director'), (req, res) => {
  // misalnya redirect
  res.redirect('/director/dashboard');
});

// ---------------------------
// HALAMAN DASHBOARD director
// ---------------------------
router.get("/dashboard", roleMiddleware("director"), async (req, res) => {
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
    const [articleRows] = await db.query("SELECT COUNT(*) as count FROM article");
    const [courseRows] = await db.query("SELECT COUNT(*) as count FROM course");
    const [participantCourseRows] = await db.query("SELECT COUNT(*) as count FROM participants_course");
    const [inhouseRows] = await db.query("SELECT COUNT(*) as count FROM inhouse_training");
    const [ebookRows] = await db.query("SELECT COUNT(*) as count FROM ebooks");
    const [userDownloadRows] = await db.query("SELECT COUNT(*) as count FROM user_downloads");

    // Ambil aktivitas terbaru (limit 10) dari semua entitas
    const [activities] = await db.query(`
      SELECT date, subject, type
      FROM (
        SELECT created_at AS date, company_name AS subject, 'proposal' AS type
        FROM proposal
        UNION ALL
        SELECT created_at AS date, company_name AS subject, 'engagement_letter' AS type
        FROM engagement_letter
        UNION ALL
        SELECT created_at AS date, title AS subject, 'article' AS type
        FROM article
        UNION ALL
        SELECT created_at AS date, course_name AS subject, 'course' AS type
        FROM course
        UNION ALL
        SELECT created_at AS date, name AS subject, 'participants_course' AS type
        FROM participants_course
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
    res.render("director/dashboard", {
      page: "dashboard",
      title: "director Dashboard",
      user: req.session.user,
      proposalsCount: proposalRows[0].count,
      engagementLettersCount: engagementLetterRows[0].count,
      articlesCount: articleRows[0].count,
      coursesCount: courseRows[0].count,
      participantCoursesCount: participantCourseRows[0].count,
      inHouseTrainingCount: inhouseRows[0].count,
      ebooksCount: ebookRows[0].count,
      userDownloadsCount: userDownloadRows[0].count,
      activities: activitiesWithBadge
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  } 
});

// API endpoint untuk mendapatkan jumlah data (dashboard counts)
router.get("/api/dashboard/counts", roleMiddleware("director"), async (req, res) => {
  try {
    // Query untuk mendapatkan jumlah setiap entitas
    const [proposalRows] = await db.query("SELECT COUNT(*) as count FROM proposal");
    const [engagementLetterRows] = await db.query("SELECT COUNT(*) as count FROM engagement_letter");
    const [articleRows] = await db.query("SELECT COUNT(*) as count FROM article");
    const [courseRows] = await db.query("SELECT COUNT(*) as count FROM course");
    const [participantCourseRows] = await db.query("SELECT COUNT(*) as count FROM participants_course");
    const [inhouseRows] = await db.query("SELECT COUNT(*) as count FROM inhouse_training");
    const [ebookRows] = await db.query("SELECT COUNT(*) as count FROM ebooks");
    const [userDownloadRows] = await db.query("SELECT COUNT(*) as count FROM user_downloads");

    res.json({
      proposalCount: proposalRows[0].count,
      engagementLetterCount: engagementLetterRows[0].count,
      articleCount: articleRows[0].count,
      courseCount: courseRows[0].count,
      participantCourseCount: participantCourseRows[0].count,
      inHouseTrainingCount: inhouseRows[0].count,
      ebooksCount: ebookRows[0].count,
      userDownloadsCount: userDownloadRows[0].count
    });
  } catch (error) {
    console.error("Error fetching counts:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// API endpoint untuk mendapatkan aktivitas CMS terbaru (semua entitas)
router.get("/api/dashboard/activities", roleMiddleware("director"), async (req, res) => {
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
        SELECT created_at AS date, title AS subject, 'article' AS type
        FROM article
        UNION ALL
        SELECT created_at AS date, course_name AS subject, 'course' AS type
        FROM course
        UNION ALL
        SELECT created_at AS date, name AS subject, 'participants_course' AS type
        FROM participants_course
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
router.get("/proposal", roleMiddleware("director"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM proposal ORDER BY id DESC");
    res.render("director/proposal", {
      page: "proposal",
      title: "director Proposal",
      user: req.session.user,
      proposals: rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE proposal (POST)
router.post("/proposal", roleMiddleware("director"), async (req, res) => {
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

    res.redirect("/director/proposal");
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
router.put("/proposal/:id", roleMiddleware("director"), async (req, res) => {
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

    res.redirect("/director/proposal");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE proposal
router.delete("/proposal/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;

    // Pastikan proposal ada
    const [rows] = await db.query("SELECT * FROM proposal WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Proposal not found");
    }

    await db.query("DELETE FROM proposal WHERE id = ?", [id]);
    res.redirect("/director/proposal");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// ACCEPT proposal => Salin data ke engagement_letter
router.post("/proposal/:id/accept", roleMiddleware("director"), async (req, res) => {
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

    res.redirect("/director/proposal");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});


/* -------------------------
 * ENGAGEMENT LETTER
 ------------------------- */

// GET all engagement letters
router.get("/engagementletter", roleMiddleware("director"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM engagement_letter ORDER BY id DESC");
    res.render("director/engagementletter", {
      page: "engagementletter",
      title: "director Engagement Letters",
      user: req.session.user,
      letters: rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE engagement_letter (POST) (Opsional)
router.post("/engagementletter", roleMiddleware("director"), async (req, res) => {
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

    res.redirect("/director/engagementletter");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// GET detail letter
router.get("/engagementletter/:id", roleMiddleware("director"), async (req, res) => {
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
router.put("/engagementletter/:id", roleMiddleware("director"), async (req, res) => {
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

    res.redirect("/director/engagementletter");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE engagement_letter
router.delete("/engagementletter/:id", roleMiddleware("director"), async (req, res) => {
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

    res.redirect("/director/engagementletter");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});


/* -------------------------
 * ARTICLE
 ------------------------- */

// Halaman menampilkan semua article
router.get("/article", roleMiddleware("director"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM article ORDER BY id DESC");
    res.render("director/article", {
      page: "article",
      title: "director Article",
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
  roleMiddleware("director"), 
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
      res.redirect("/director/article");
    } catch (error) {
      console.error(error);
      res.status(500).send("Internal Server Error");
    }
  }
);

// Halaman edit article
router.get("/article/:id/edit", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query("SELECT * FROM article WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Article not found");
    }
    res.render("director/editArticle", {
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
  roleMiddleware("director"), 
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
      
      res.redirect("/director/article");
    } catch (error) {
      console.error(error);
      res.status(500).send("Internal Server Error");
    }
  }
);

// Proses delete article (DELETE)
router.delete("/article/:id", roleMiddleware("director"), async (req, res) => {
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

    res.redirect("/director/article");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});


// Konfigurasi storage untuk course_image
const courseStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, '../public/uploads/course');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  },
});

// Filter untuk file gambar
const imageFilter = function (req, file, cb) {
  const allowedTypes = /jpeg|jpg|png|gif/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only images are allowed (jpeg, jpg, png, gif)'));
  }
};

const uploadCourse = multer({
  storage: courseStorage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // Maksimum 5MB
});


/* -------------------------
 * COURSE ROUTES
 ------------------------- */

// GET semua kursus
router.get("/course", roleMiddleware("director"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM course ORDER BY id DESC");
    res.render("director/course", {
      page: "course",
      title: "director Course",
      user: req.session.user,
      courses: rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE kursus baru (POST)
router.post("/course", roleMiddleware("director"), uploadCourse.single("course_image"), async (req, res) => {
  try {
    const {
      course_name,
      learning_topic,
      category,
      price,
      implementation_date,
      course_content
    } = req.body;

    let imagePath = null;
    if (req.file) {
      imagePath = `uploads/course/${req.file.filename}`;
    }

    const sql = `
      INSERT INTO course (
        course_name, learning_topic, category, price, implementation_date, course_image, course_content
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    await db.query(sql, [
      course_name,
      learning_topic,
      category,
      price || 0,
      implementation_date,
      imagePath,
      course_content
    ]);

    res.redirect("/director/course");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// GET detail kursus (untuk modal view/edit)
router.get("/course/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query("SELECT * FROM course WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Course not found");
    }

    const course = rows[0];
    // Format the implementation_date ke YYYY-MM-DD
    if (course.implementation_date) {
      const date = new Date(course.implementation_date);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      course.implementation_date = `${year}-${month}-${day}`;
    }

    res.json(course); 
  } catch (error) {
    console.error("Error fetching course:", error);
    res.status(500).send("Internal Server Error");
  }
});

// UPDATE kursus (PUT)
router.put("/course/:id", roleMiddleware("director"), uploadCourse.single("course_image"), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      course_name,
      learning_topic,
      category,
      price,
      implementation_date,
      course_content
    } = req.body;

    const [oldRows] = await db.query("SELECT * FROM course WHERE id = ?", [id]);
    if (oldRows.length === 0) {
      return res.status(404).send("Course not found");
    }
    const oldCourse = oldRows[0];

    let imagePath = oldCourse.course_image;
    if (req.file) {
      imagePath = `uploads/course/${req.file.filename}`;
      // Hapus file lama jika ada
      if (oldCourse.course_image) {
        const oldImagePath = path.join(__dirname, '../public', oldCourse.course_image);
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
    }

    const sql = `
      UPDATE course
      SET 
        course_name = ?, 
        learning_topic = ?, 
        category = ?, 
        price = ?, 
        implementation_date = ?, 
        course_image = ?, 
        course_content = ?
      WHERE id = ?
    `;
    await db.query(sql, [
      course_name,
      learning_topic,
      category,
      price || 0,
      implementation_date,
      imagePath,
      course_content,
      id
    ]);

    res.redirect("/director/course");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE kursus
router.delete("/course/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM course WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Course not found");
    }
    const course = rows[0];

    // Hapus file gambar jika ada
    if (course.course_image) {
      const imagePath = path.join(__dirname, '../public', course.course_image);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    // Hapus data kursus
    await db.query("DELETE FROM course WHERE id = ?", [id]);
    res.redirect("/director/course");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});


/* -------------------------
 * PARTICIPANTS COURSE ROUTES
 ------------------------- */

// Fungsi untuk mengonversi nomor telepon
function convertPhoneNumber(phone) {
  phone = phone.replace(/\D/g, '');

  if (phone.startsWith('08')) {
    return '62' + phone.slice(1);
  } else if (phone.startsWith('0')) {
    return '62' + phone.slice(1);
  } else if (phone.startsWith('62')) {
    return phone;
  } else if (phone.startsWith('8') || phone.startsWith('7')) {
    return '62' + phone;
  } else {
    return phone;
  }
}

// GET semua peserta kursus
router.get("/participantscourse", roleMiddleware("director"), async (req, res) => {
  try {
    const [courses] = await db.query("SELECT id, course_name FROM course ORDER BY course_name ASC");

    const [participants] = await db.query(`
      SELECT pc.*, c.course_name 
      FROM participants_course pc
      JOIN course c ON pc.course_id = c.id
      ORDER BY pc.id DESC
    `);

    const participantsWithConvertedPhone = participants.map(participant => {
      return {
        ...participant,
        converted_phone: convertPhoneNumber(participant.phone)
      };
    });

    res.render("director/participantscourse", {
      page: "participantscourse",
      title: "director Participants Course",
      user: req.session.user,
      participants: participantsWithConvertedPhone,
      courses: courses
    });
  } catch (error) {
    console.error("Error fetching participants or courses:", error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE peserta kursus (POST)
router.post("/participantscourse", roleMiddleware("director"), async (req, res) => {
  try {
    let { name, email, phone, company_institution, status, course_id } = req.body;

    phone = phone.replace(/\D/g, '');
    if (phone.startsWith('08')) {
        phone = '62' + phone.slice(1);
    } else if (phone.startsWith('0')) {
        phone = '62' + phone.slice(1);
    } else if (!phone.startsWith('62')) {
        phone = '62' + phone;
    }

    if (!name || !email || !phone || !course_id) {
      return res.status(400).send("Name, Email, Phone, and Course are required.");
    }

    const sql = `
      INSERT INTO participants_course 
      (name, email, phone, company_institution, status, course_id) 
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    await db.query(sql, [
      name,
      email,
      phone,
      company_institution || null,
      status || 'Pending',
      course_id
    ]);

    res.redirect("/director/participantscourse");
  } catch (error) {
    console.error("Error creating participant:", error);
    res.status(500).send("Internal Server Error");
  }
});

// GET detail peserta kursus (untuk modal view/edit)
router.get("/participantscourse/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query(`
      SELECT pc.*, c.course_name 
      FROM participants_course pc
      JOIN course c ON pc.course_id = c.id
      WHERE pc.id = ?
    `, [id]);

    if (rows.length === 0) {
      return res.status(404).send("Participant not found");
    }

    const participant = {
      ...rows[0],
      converted_phone: convertPhoneNumber(rows[0].phone)
    };

    res.json(participant);
  } catch (error) {
    console.error("Error fetching participant:", error);
    res.status(500).send("Internal Server Error");
  }
});

// UPDATE peserta kursus (PUT)
router.put("/participantscourse/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;
    let { name, email, phone, company_institution, status, course_id } = req.body;

    phone = phone.replace(/\D/g, '');
    if (phone.startsWith('08')) {
        phone = '62' + phone.slice(1);
    } else if (phone.startsWith('0')) {
        phone = '62' + phone.slice(1);
    } else if (!phone.startsWith('62')) {
        phone = '62' + phone;
    }

    if (!name || !email || !phone || !course_id) {
      return res.status(400).send("Name, Email, Phone, and Course are required.");
    }

    const sql = `
      UPDATE participants_course
      SET name = ?, email = ?, phone = ?, company_institution = ?, status = ?, course_id = ?
      WHERE id = ?
    `;
    await db.query(sql, [
      name,
      email,
      phone,
      company_institution || null,
      status || 'Pending',
      course_id,
      id
    ]);

    res.redirect("/director/participantscourse");
  } catch (error) {
    console.error("Error updating participant:", error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE peserta kursus
router.delete("/participantscourse/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM participants_course WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Participant not found");
    }

    await db.query("DELETE FROM participants_course WHERE id = ?", [id]);
    res.redirect("/director/participantscourse");
  } catch (error) {
    console.error("Error deleting participant:", error);
    res.status(500).send("Internal Server Error");
  }
});


// Konfigurasi storage untuk profile_image
const storageProfile = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, '../public/uploads/users');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  },
});
const imageFilterProfile = function (req, file, cb) {
  const allowedTypes = /jpeg|jpg|png|gif/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only images are allowed (jpeg, jpg, png, gif)'));
  }
};
const uploadProfile = multer({
  storage: storageProfile,
  fileFilter: imageFilterProfile,
  limits: { fileSize: 5 * 1024 * 1024 }
});

// Middleware director
router.use(roleMiddleware("director"));

/* -------------------------
 * INHOUSE TRAINING ROUTES
 ------------------------- */

// Fungsi convertPhoneNumber sudah didefinisikan di atas, bisa dipakai juga
// GET semua inhouse training
router.get("/inhousetraining", roleMiddleware("director"), async (req, res) => {
  try {
    const [trainings] = await db.query("SELECT * FROM inhouse_training ORDER BY id DESC");
    res.render("director/inhousetraining", {
      page: "inhousetraining",
      title: "director Inhouse Training",
      user: req.session.user,
      trainings: trainings
    });
  } catch (error) {
    console.error("Error fetching inhouse trainings:", error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE inhouse training (POST)
router.post("/inhousetraining", roleMiddleware("director"), async (req, res) => {
  try {
    let { name, email, phoneNumber, companyName, numberParticipants, requestDate, topicTraining, notes } = req.body;

    phoneNumber = phoneNumber.replace(/\D/g, '');
    if (phoneNumber.startsWith('08')) {
        phoneNumber = '62' + phoneNumber.slice(1);
    } else if (phoneNumber.startsWith('0')) {
        phoneNumber = '62' + phoneNumber.slice(1);
    } else if (!phoneNumber.startsWith('62')) {
        phoneNumber = '62' + phoneNumber;
    }

    if (!name || !email || !phoneNumber || !numberParticipants || !requestDate || !topicTraining) {
      return res.status(400).send("Name, Email, Phone Number, Number of Participants, Request Date, and Topic Training are required.");
    }

    const sql = `
      INSERT INTO inhouse_training 
      (name, email, phoneNumber, companyName, numberParticipants, requestDate, topicTraining, notes) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    await db.query(sql, [
      name,
      email,
      phoneNumber,
      companyName || null,
      numberParticipants,
      requestDate,
      topicTraining,
      notes || null
    ]);

    res.redirect("/director/inhousetraining");
  } catch (error) {
    console.error("Error creating inhouse training:", error);
    res.status(500).send("Internal Server Error");
  }
});

// GET detail inhouse training
router.get("/inhousetraining/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query("SELECT * FROM inhouse_training WHERE id = ?", [id]);

    if (rows.length === 0) {
      return res.status(404).send("Inhouse Training not found");
    }

    const training = {
      ...rows[0],
      converted_phoneNumber: convertPhoneNumber(rows[0].phoneNumber)
    };

    res.json(training);
  } catch (error) {
    console.error("Error fetching inhouse training:", error);
    res.status(500).send("Internal Server Error");
  }
});

// UPDATE inhouse training (PUT)
router.put("/inhousetraining/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;
    let { name, email, phoneNumber, companyName, numberParticipants, requestDate, topicTraining, notes } = req.body;

    phoneNumber = phoneNumber.replace(/\D/g, '');
    if (phoneNumber.startsWith('08')) {
        phoneNumber = '62' + phoneNumber.slice(1);
    } else if (phoneNumber.startsWith('0')) {
        phoneNumber = '62' + phoneNumber.slice(1);
    } else if (!phoneNumber.startsWith('62')) {
        phoneNumber = '62' + phoneNumber;
    }

    if (!name || !email || !phoneNumber || !numberParticipants || !requestDate || !topicTraining) {
      return res.status(400).send("Name, Email, Phone Number, Number of Participants, Request Date, and Topic Training are required.");
    }

    const sql = `
      UPDATE inhouse_training
      SET name = ?, email = ?, phoneNumber = ?, companyName = ?, numberParticipants = ?, requestDate = ?, topicTraining = ?, notes = ?
      WHERE id = ?
    `;
    await db.query(sql, [
      name,
      email,
      phoneNumber,
      companyName || null,
      numberParticipants,
      requestDate,
      topicTraining,
      notes || null,
      id
    ]);

    res.redirect("/director/inhousetraining");
  } catch (error) {
    console.error("Error updating inhouse training:", error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE inhouse training
router.delete("/inhousetraining/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM inhouse_training WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Inhouse Training not found");
    }

    await db.query("DELETE FROM inhouse_training WHERE id = ?", [id]);
    res.redirect("/director/inhousetraining");
  } catch (error) {
    console.error("Error deleting inhouse training:", error);
    res.status(500).send("Internal Server Error");
  }
});


/* -------------------------
 * EBOOK MANAGEMENT
 ------------------------- */

// READ (GET all ebooks)
router.get("/ebook", roleMiddleware("director"), async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM ebooks ORDER BY id DESC");
    res.render("director/ebook", {
      page: "ebook",
      title: "director Ebook",
      user: req.session.user,
      ebooks: rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// CREATE (POST new ebook)
router.post("/ebook", roleMiddleware("director"), async (req, res) => {
  try {
    const { title, slug, file_url } = req.body;

    const sql = `
      INSERT INTO ebooks (title, slug, file_url)
      VALUES (?, ?, ?)
    `;
    await db.query(sql, [title, slug, file_url]);
    res.redirect("/director/ebook");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// GET detail ebook by ID
router.get("/ebook/:id", roleMiddleware("director"), async (req, res) => {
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
router.put("/ebook/:id", roleMiddleware("director"), async (req, res) => {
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
    res.redirect("/director/ebook");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE ebook
router.delete("/ebook/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM ebooks WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Ebook not found");
    }

    await db.query("DELETE FROM ebooks WHERE id = ?", [id]);
    res.redirect("/director/ebook");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
});

// Tampilkan list user_download
router.get("/user-download", roleMiddleware("director"), async (req, res) => {
  try {
    const sql = `
      SELECT ud.*, e.title AS ebook_title
      FROM user_downloads ud
      JOIN ebooks e ON ud.ebook_id = e.id
      ORDER BY ud.id DESC
    `;
    const [rows] = await db.query(sql);
    res.render("director/userDownload", {
      page: "userDownload",
      title: "User Download Management",
      user: req.session.user,
      userDownloads: rows
    });
  } catch (error) {
    console.error("Error fetching user downloads:", error);
    res.status(500).send("Internal Server Error");
  }
});

// DELETE user download
router.delete("/user-download/:id", roleMiddleware("director"), async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM user_downloads WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).send("Data user download not found");
    }

    await db.query("DELETE FROM user_downloads WHERE id = ?", [id]);
    res.redirect("/director/user-download");
  } catch (error) {
    console.error("Error deleting user download:", error);
    res.status(500).send("Internal Server Error");
  }
});

module.exports = router;
