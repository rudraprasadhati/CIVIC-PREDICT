const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

router.use(authenticate, authorizeRoles('admin'));

// Command center & analytics
router.get('/command-center', adminController.getCommandCenterStats);
router.get('/analytics/reports', adminController.getAnalyticsReports);
router.get('/geographic', adminController.getGeographicIntelligence);

// Grievance assignment & prediction
router.patch('/grievances/:id/assign', adminController.assignOrReassignGrievance);
router.get('/predictions', adminController.getPredictiveIntelligence);
router.post('/predictions/:id/recalculate', adminController.recalculateSingleGrievance);

// Escalation management
router.get('/escalations', adminController.listEscalations);
router.post('/escalations', adminController.createManualEscalation);
router.patch('/escalations/:id', adminController.updateEscalationStatus);
router.post('/escalations/run-sweep', adminController.runEscalationSweep);

// Departments
router.get('/departments', adminController.listDepartments);
router.post('/departments', adminController.createDepartment);
router.patch('/departments/:id', adminController.updateDepartment);

// Officers
router.get('/officers', adminController.listOfficers);
router.post('/officers', adminController.createOfficer);
router.patch('/officers/:id', adminController.updateOfficer);

// SLA & Predictive Policy configuration
router.get('/sla-configs', adminController.getSlaConfigurations);
router.patch('/sla-configs/global', adminController.updateGlobalPolicy);
router.patch('/sla-configs/category/:id', adminController.updateCategorySla);

module.exports = router;

