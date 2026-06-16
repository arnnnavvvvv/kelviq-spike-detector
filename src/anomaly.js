// Compute mean of an array
function mean(arr) {
  return arr.reduce((sum, val) => sum + val, 0) / arr.length;
}

// Compute standard deviation of an array
function stdDev(arr, avg) {
  const avg_ = avg ?? mean(arr);
  const squaredDiffs = arr.map(val => Math.pow(val - avg_, 2));
  return Math.sqrt(mean(squaredDiffs));
}

// Compute Z-score of a single value against a dataset
function zScore(value, avg, std) {
  // If std is 0, all historical values are identical
  // Any deviation from that is technically infinite — treat as anomaly
  if (std === 0) return value > avg ? Infinity : 0;
  return (value - avg) / std;
}

// Analyze a customer's current usage against their historical usage
export function analyzeCustomer(customerId, history, current) {
  // Need at least 10 data points for Z-score to be meaningful
  if (history.length < 10) {
    return {
      customerId,
      status: 'insufficient_data',
      dataPoints: history.length,
      message: `Need at least 10 data points, have ${history.length}`,
    };
  }

  const avg = mean(history);
  const std = stdDev(history, avg);
  const z = zScore(current, avg, std);

  const isAnomaly = z > 3;

  return {
    customerId,
    status: isAnomaly ? 'anomaly' : 'normal',
    currentUsage: current,
    mean: Math.round(avg),
    stdDev: Math.round(std),
    zScore: parseFloat(z.toFixed(2)),
    dataPoints: history.length,
    // Human readable explanation
    message: isAnomaly
      ? `Usage is ${z.toFixed(1)} standard deviations above normal (${current} tokens vs avg ${Math.round(avg)})`
      : `Usage is within normal range`,
  };
}