const User = require('../models/User');

// REGISTER CONTROLLER
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.render('register', { message: 'User already exists! Please login instead.' });
    }

    const newUser = new User({ name, email, password });
    await newUser.save();

    res.render('login', { message: 'Registration successful! Please login now.' });
  } catch (err) {
    console.error('Error during registration:', err);
    res.render('register', { message: 'Something went wrong. Please try again later.' });
  }
};

// LOGIN CONTROLLER
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.render('login', { message: 'No user found with that email.' });
    }

    if (user.password !== password) {
      return res.render('login', { message: 'Incorrect password. Try again.' });
    }

    // Login successful
    res.render('dona', { user, message: 'Welcome back! Make your impact today.' });
  } catch (err) {
    console.error('Error during login:', err);
    res.render('login', { message: 'Something went wrong. Please try again later.' });
  }
};
