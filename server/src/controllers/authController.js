const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Workspace = require('../models/Workspace');

const generateToken = (id) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is missing in server/.env');
  }
  return jwt.sign({ id }, secret, { expiresIn: '7d' });
};

const makeSlug = (text) =>
  String(text || 'workspace')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') + '-' + Date.now().toString(36);

// @desc    Register new user & create default workspace
// @route   POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;
    const workspaceName = req.body.workspaceName?.trim();

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'कृपया नाव, ईमेल आणि पासवर्ड भरा.' });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'हा ईमेल आधीच रजिस्टर आहे.' });
    }

    const user = await User.create({ name, email, password });

    const finalWsName = workspaceName || `${name}'s Workspace`;
    const workspace = await Workspace.create({
      name: finalWsName,
      slug: makeSlug(finalWsName),
      ownerId: user._id,
    });

    const token = generateToken(user._id);

    return res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      workspaceId: workspace._id,
      workspaceName: workspace.name,
      token,
    });
  } catch (error) {
    console.error('[registerUser error]:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    if (error.code === 11000) {
      return res.status(400).json({ message: 'हा ईमेल किंवा वर्कस्पेस आधीच अस्तित्वात आहे.' });
    }
    return res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password) {
      return res.status(400).json({ message: 'कृपया ईमेल आणि पासवर्ड भरा.' });
    }

    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'ईमेल किंवा पासवर्ड चुकीचा आहे.' });
    }

    const workspace = await Workspace.findOne({ ownerId: user._id });
    const token = generateToken(user._id);

    return res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      workspaceId: workspace ? workspace._id : null,
      workspaceName: workspace ? workspace.name : null,
      token,
    });
  } catch (error) {
    console.error('[loginUser error]:', error);
    return res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Get current logged-in user profile
// @route   GET /api/auth/me
const getMe = async (req, res) => {
  try {
    const workspace = await Workspace.findOne({ ownerId: req.user._id });
    return res.json({
      user: req.user,
      workspace,
    });
  } catch (error) {
    console.error('[getMe error]:', error);
    return res.status(500).json({ message: error.message || 'Server error' });
  }
};

module.exports = { registerUser, loginUser, getMe };