// routes/auth.js
const express = require("express");
const pool = require("../config/database"); // Pastikan ini adalah konfigurasi koneksi database Anda
const bcrypt = require('bcryptjs'); // Import bcryptjs
const router = express.Router();

// Halaman Login
router.get("/", (req, res) => {
  // Cek jika user sudah login
  if (req.session.user) {
    // Redirect berdasarkan role
    switch (req.session.user.role) {
      case "director":
        return res.redirect("/director");
      case "administration":
        return res.redirect("/administration");
      case "marketing":
        return res.redirect("/marketing");
      case "author":
          return res.redirect("/author");
      case "superadmin":
        return res.redirect("/superadmin");
      default:
        return res.redirect("/user");
    }
  }
  res.render("login", { title: 'Login' });
});

// Route /login - sama seperti route /
router.get("/login", (req, res) => {
  // Cek jika user sudah login
  if (req.session.user) {
    // Redirect berdasarkan role
    switch (req.session.user.role) {
      case "director":
        return res.redirect("/director");
      case "administration":
        return res.redirect("/administration");
      case "marketing":
        return res.redirect("/marketing");
      case "author":
          return res.redirect("/author");
      case "superadmin":
        return res.redirect("/superadmin");
      default:
        return res.redirect("/user");
    }
  }
  res.render("login", { title: 'Login' });
});

// Proses Login
router.post("/login", async (req, res) => {
  const { email, password } = req.body; // Ambil email dan password dari form login
  console.log(`Login attempt for email: ${email}`);

  try {
    // Cari user berdasarkan email
    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    console.log(`User found: ${rows.length > 0}`);

    if (rows.length === 0) {
      // Jika user tidak ditemukan
      req.flash('error_msg', 'Email atau password salah');
      return res.redirect("/login");
    }

    const user = rows[0]; // Ambil data user dari hasil query
    console.log(`User role: ${user.role}`);

    // Verifikasi password menggunakan bcrypt
    const isMatch = await bcrypt.compare(password, user.password);
    console.log(`Password match: ${isMatch}`);

    if (!isMatch) {
      // Jika password tidak cocok
      req.flash('error_msg', 'Email atau password salah');
      return res.redirect("/login");
    }

    // Update status menjadi 'online'
    await pool.query("UPDATE users SET status = 'online' WHERE id = ?", [user.id]);
    console.log('User status updated to online');

    // Simpan data user ke session
    req.session.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      fullname: user.fullname,
      profile_image: user.profile_image
    };
    console.log('User session set');

    // Redirect user ke halaman sesuai role
    switch (user.role) {
      case "director":
        res.redirect("/director");
        break;
      case "administration":
        res.redirect("/administration");
        break;
      case "marketing":
        res.redirect("/marketing");
        break;
      case "author":
        res.redirect("/author");
        break;
      case "superadmin":
        res.redirect("/superadmin");
        break;
      default:
        res.redirect("/user"); // Default redirect jika perlu
    }
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Terjadi kesalahan pada server');
    res.redirect("/login");
  }
});

// Logout
router.get("/logout", async (req, res) => {
  try {
    if (req.session.user && req.session.user.id) {
      // Update status menjadi 'offline'
      await pool.query("UPDATE users SET status = 'offline' WHERE id = ?", [req.session.user.id]);
      console.log('User status updated to offline');
    }

    req.session.destroy((err) => {
      if (err) {
        console.error(err);
        req.flash('error_msg', 'Terjadi kesalahan saat logout');
        return res.redirect('/superadmin');
      }
      res.redirect("/login");
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Terjadi kesalahan pada server');
    res.redirect('/login');
  }
});

module.exports = router;
