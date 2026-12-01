const Grievance = require('../models/Grievance');

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'for', 'to', 'in',
  'of', 'with', 'near', 'from', 'by', 'this', 'that', 'it', 'are', 'was', 'be',
  'has', 'have', 'been', 'not', 'very', 'there', 'here', 'area', 'road', 'ward',
  'bhubaneswar', 'please', 'issue', 'problem', 'complaint', 'days', 'since',
]);

function tokenize(text = '') {
  return new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
  );
}

function jaccardSimilarity(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function haversineDistanceKm(coordA, coordB) {
  if (
    !coordA?.lat || !coordA?.lng ||
    !coordB?.lat || !coordB?.lng
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(coordB.lat - coordA.lat);
  const dLng = toRad(coordB.lng - coordA.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(coordA.lat)) *
      Math.cos(toRad(coordB.lat)) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function detectDuplicateComplaints({
  category,
  ward,
  location,
  title = '',
  description = '',
  coordinates = null,
  excludeGrievanceId = null,
}) {
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const query = {
    category,
    status: { $ne: 'Rejected' },
    createdAt: { $gte: fourteenDaysAgo },
  };
  if (excludeGrievanceId) {
    query._id = { $ne: excludeGrievanceId };
  }

  const candidates = await Grievance.find(query)
    .select('ticketId category ward location title description coordinates status createdAt')
    .limit(60)
    .lean();

  const sourceTokens = tokenize(`${title} ${location} ${description}`);
  const locationTokens = tokenize(location);

  const matches = [];
  let wardCategoryCount = 0;

  for (const candidate of candidates) {
    const sameWard = candidate.ward === ward;
    if (sameWard) wardCategoryCount += 1;

    const candTokens = tokenize(
      `${candidate.title || ''} ${candidate.location} ${candidate.description}`
    );
    const candLocTokens = tokenize(candidate.location);

    const textSim = jaccardSimilarity(sourceTokens, candTokens);
    const locSim = jaccardSimilarity(locationTokens, candLocTokens);
    const distKm = haversineDistanceKm(coordinates, candidate.coordinates);

    let geoBonus = 0;
    if (distKm !== null && distKm <= 0.6) {
      geoBonus = 0.28;
    } else if (distKm !== null && distKm <= 1.5) {
      geoBonus = 0.14;
    } else if (sameWard) {
      geoBonus = 0.15;
    }

    const combined = Math.min(1, textSim * 0.45 + locSim * 0.35 + geoBonus);
    const similarityScore = Math.round(combined * 100);

    if (similarityScore >= 38 || (sameWard && locSim >= 0.3)) {
      matches.push({
        grievance: candidate._id,
        ticketId: candidate.ticketId,
        similarityScore,
        status: candidate.status,
        location: candidate.location,
        createdAt: candidate.createdAt,
      });
    }
  }

  matches.sort((a, b) => b.similarityScore - a.similarityScore);

  return {
    possibleDuplicates: matches.slice(0, 5),
    repeatCount: Math.max(matches.length, wardCategoryCount >= 3 ? wardCategoryCount - 1 : 0),
    wardCategoryRecentCount: wardCategoryCount,
  };
}

module.exports = {
  detectDuplicateComplaints,
};

