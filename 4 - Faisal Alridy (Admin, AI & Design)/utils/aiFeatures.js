// utils/aiFeatures.js
// AI feature of GearZone: sentiment analysis on product reviews (MODERATE level in the guidelines)
const Sentiment = require('sentiment');

const sentimentEngine = new Sentiment();

// ---------------------------------------------------------------------
// SENTIMENT ANALYSIS on reviews (npm "sentiment" library)
// The library gives each word a score (good = +3, bad = -3 ...) and adds them up.
// We turn the total score into a simple label: positive / neutral / negative.
// ---------------------------------------------------------------------
function analyzeSentiment(text) {
  const result = sentimentEngine.analyze(text);
  const label = result.score > 1 ? 'positive' : result.score < -1 ? 'negative' : 'neutral';
  return { score: result.score, label };
}

module.exports = { analyzeSentiment };
