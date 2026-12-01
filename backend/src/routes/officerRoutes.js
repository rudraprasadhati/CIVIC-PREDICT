const express = require('express');
const router = express.Router();
const officerController = require('../controllers/officerController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');

router.use(authenticate, authorizeRoles('officer'));

router.get('/dashboard', officerController.getOfficerDashboard);
router.get('/risk-monitoring', officerController.getRiskMonitoring);
router.get('/escalations', officerController.getOfficerEscalations);
router.patch('/escalations/:id', officerController.updateOfficerEscalation);

router.post('/grievances/:id/accept', officerController.acceptAssignment);
router.patch(
  '/grievances/:id/status',
  uploadImage.single('resolutionImage'),
  officerController.updateGrievanceStatus
);
router.post('/grievances/:id/reassignment-request', officerController.requestReassignment);

module.exports = router;
