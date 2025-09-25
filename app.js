//app.js
const express = require("express");
const session = require("express-session");
const path = require("path");
const flash = require('connect-flash');
const methodOverride = require('method-override');

const authRoutes = require("./routes/auth");
const directorRoutes = require("./routes/director");
const administrationRoutes = require("./routes/administration");
const marketingRoutes = require("./routes/marketing");
const superadminRoutes = require("./routes/superadmin");
const authorRoutes = require("./routes/author");
const publicRoutes = require("./routes/publicRoutes");

const app = express();
const PORT = 3000;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, "public")));
app.set("view engine", "ejs");

// Setup session
app.use(session({
  secret: 'your_secret_key',
  resave: true,
  saveUninitialized: false,
  cookie: { 
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 30 * 60 * 1000, // 30 menit
    sameSite: 'lax'  // Mengizinkan session bekerja di tab baru
  },
  rolling: true, // Reset waktu expired setiap request
}));

// Setup flash
app.use(flash());

app.use((req, res, next) => {
  if (req.session && req.session.user) {
    res.locals.user = req.session.user; // Membuat user tersedia di semua views
    
    // Update last activity
    req.session.user.lastActivity = Date.now();
  }
  next();
});

// Middleware untuk menetapkan variabel lokal untuk flash messages
app.use((req, res, next) => {
  res.locals.success_msg = req.flash('success_msg');
  res.locals.error_msg = req.flash('error_msg');
  next();
});

// Routes
app.use("/", authRoutes);
app.use("/director", directorRoutes);
app.use("/administration", administrationRoutes);
app.use("/marketing", marketingRoutes);
app.use("/superadmin", superadminRoutes);
app.use("/author", authorRoutes);
app.use("/public", publicRoutes)


// Start server
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
