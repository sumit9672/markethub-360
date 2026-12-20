const Lead = require('../models/Lead');
const Workspace = require('../models/Workspace');

const getWorkspace = async (userId) => Workspace.findOne({ ownerId: userId });

// @desc    Get leads for current workspace
// @route   GET /api/leads
const getLeads = async (req, res) => {
  try {
    const workspace = await getWorkspace(req.user._id);
    if (!workspace) return res.status(404).json({ message: 'Workspace सापडले नाही.' });

    const leads = await Lead.find({ workspaceId: workspace._id }).sort({ createdAt: -1 });
    res.json({ leads });
  } catch (error) {
    console.error('[getLeads error]:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Create a new lead
// @route   POST /api/leads
const createLead = async (req, res) => {
  try {
    const workspace = await getWorkspace(req.user._id);
    if (!workspace) return res.status(404).json({ message: 'Workspace सापडले नाही.' });

    const { name, email, phone, source, budget, status, notes } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ message: 'कृपया लीडचे नाव भरा.' });
    }

    const lead = await Lead.create({
      workspaceId: workspace._id,
      name: name.trim(),
      email: email?.trim() || '',
      phone: phone?.trim() || '',
      source: source || 'meta_ads',
      budget: Number(budget) || 0,
      status: status || 'New',
      notes: notes?.trim() || '',
    });

    res.status(201).json({ lead });
  } catch (error) {
    console.error('[createLead error]:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Update lead status / notes
// @route   PATCH /api/leads/:id
const updateLeadStatus = async (req, res) => {
  try {
    const workspace = await getWorkspace(req.user._id);
    if (!workspace) return res.status(404).json({ message: 'Workspace सापडले नाही.' });

    const { status, notes } = req.body;
    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, workspaceId: workspace._id },
      {
        ...(status ? { status } : {}),
        ...(notes !== undefined ? { notes } : {}),
      },
      { new: true }
    );

    if (!lead) return res.status(404).json({ message: 'Lead सापडली नाही.' });
    res.json({ lead });
  } catch (error) {
    console.error('[updateLeadStatus error]:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

module.exports = { getLeads, createLead, updateLeadStatus };