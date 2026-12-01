const express = require('express');
const router = express.Router();
const grievanceController = require('../controllers/grievanceController');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');

router.use(authenticate);

router.get('/citizen/dashboard', authorizeRoles('citizen'), grievanceController.getCitizenDashboard);
router.post('/check-duplicates', authorizeRoles('citizen'), grievanceController.checkDuplicatePreview);

router.get('/', grievanceController.listGrievances);
router.post(
  '/',
  authorizeRoles('citizen'),
  uploadImage.single('image'),
  grievanceController.createGrievance
);
router.get('/:id', grievanceController.getGrievanceById);
router.post('/:id/reopen', authorizeRoles('citizen'), grievanceController.reopenGrievance);
router.post('/:id/feedback', authorizeRoles('citizen'), grievanceController.submitFeedback);

module.exports = router;

