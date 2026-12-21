const crypto = require('crypto');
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
      return res.status(400).json({ message: 'Please enter name, email, and password.' });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'This email is already registered.' });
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
      return res.status(400).json({ message: 'This email or workspace already exists.' });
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
      return res.status(400).json({ message: 'Please enter email and password.' });
    }

    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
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

// @desc    Generate password reset token
// @route   POST /api/auth/forgot-password

const nodemailer = require('nodemailer');

const sendResetEmail = async (toEmail, resetUrl) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('RESEND_API_KEY is missing in environment variables.');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'MarketHub 360 <onboarding@resend.dev>',
      to: [toEmail],
      subject: 'Reset Your MarketHub 360 Password',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #1e293b; margin-top: 0;">MarketHub 360</h2>
          <p style="color: #334155;">We received a request to reset your password.</p>
          <p style="color: #334155;">Click the button below to set a new password (valid for 15 minutes):</p>
          <a href="${resetUrl}" style="display: inline-block; margin: 16px 0; padding: 12px 24px; background-color: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold;">
            Reset Password
          </a>
          <p style="color: #64748b; font-size: 13px;">If you did not request this, you can safely ignore this email.</p>
        </div>
      `,
    }),
  });

  if (!response.ok) {
    const errData = await response.text();
    throw new Error(`Resend API error: ${errData}`);
  }
};

// @desc    Send password reset link to user email
// @route   POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ message: 'Please enter your registered email.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email.' });
    }

    const rawToken = crypto.randomBytes(20).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const frontendUrl = process.env.CLIENT_URL || 'https://markethub-360.onrender.com';
    const resetUrl = `${frontendUrl}/?resetToken=${rawToken}`;

    await sendResetEmail(user.email, resetUrl);

    return res.json({
      message: 'A password reset link has been sent to your email address.',
    });
  } catch (error) {
    console.error('[forgotPassword error]:', error);
    return res.status(500).json({ message: 'Failed to send reset email. Please try again.' });
  }
};

// @desc    Reset password using token
// @route   POST /api/auth/reset-password/:token
const resetPassword = async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(req.params.token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token.' });
    }

    user.password = password;
    user.resetPasswordToken = '';
    user.resetPasswordExpire = undefined;
    await user.save();

    return res.json({ message: 'Password reset successful. You can now sign in.' });
  } catch (error) {
    console.error('[resetPassword error]:', error);
    return res.status(500).json({ message: error.message || 'Server error' });
  }
};

module.exports = { registerUser, loginUser, getMe, forgotPassword, resetPassword };