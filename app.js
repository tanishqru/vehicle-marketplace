require('dotenv').config();
const path = require('node:path');
const express = require('express');
const session = require('express-session');
const FirestoreSessionStore = require('./middleware/firestoreSessionStore');
const attachUser = require('./middleware/attachUser');
const asyncHandler = require('./utils/asyncHandler');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  store: new FirestoreSessionStore(),
  secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 }, // 7 days
}));

app.use(asyncHandler(attachUser));

app.use((req, res, next) => {
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  res.locals.currentPath = req.path;
  next();
});

app.use(require('./routes'));

app.use((req, res) => {
  res.status(404).render('errors/404', { title: 'Not found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('errors/500', { title: 'Something went wrong', error: err });
});

module.exports = app;
