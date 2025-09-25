//middleware/roleMiddleware.js
const roleMiddleware = (requiredRole) => {
  return (req, res, next) => {
    // Tambahkan header cache control
    res.header('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.header('Expires', '-1');
    res.header('Pragma', 'no-cache');
    
    if (!req.session || !req.session.user) {
      req.flash('error_msg', 'Silakan login terlebih dahulu');
      return res.redirect('/login');
    }
    
    if (req.session.user.role !== requiredRole) {
      req.flash('error_msg', 'Anda tidak memiliki izin untuk mengakses halaman ini.');
      return res.redirect('/login');
    }
    
    // Tambahkan pengecekan timestamp session
    if (req.session.user.lastActivity) {
      const currentTime = Date.now();
      const lastActivity = req.session.user.lastActivity;
      const inactiveTime = currentTime - lastActivity;
      
      // Jika tidak aktif lebih dari 30 menit, logout
      if (inactiveTime > 30 * 60 * 1000) {
        req.session.destroy();
        req.flash('error_msg', 'Sesi Anda telah berakhir. Silakan login kembali.');
        return res.redirect('/login');
      }
    }
    
    // Update timestamp aktivitas terakhir
    req.session.user.lastActivity = Date.now();
    next();
  };
};

module.exports = roleMiddleware;
