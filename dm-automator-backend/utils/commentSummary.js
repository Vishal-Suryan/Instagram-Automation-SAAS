const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "but",
  "by",
  "for",
  "from",
  "good",
  "great",
  "hello",
  "i",
  "in",
  "is",
  "it",
  "love",
  "my",
  "of",
  "on",
  "so",
  "that",
  "the",
  "this",
  "to",
  "was",
  "we",
  "with",
  "you",
  "your",
]);

const POSITIVE_WORDS = [
  "amazing",
  "awesome",
  "beautiful",
  "cool",
  "excellent",
  "good",
  "great",
  "helpful",
  "love",
  "lovely",
  "nice",
  "perfect",
  "super",
];

const NEGATIVE_WORDS = [
  "bad",
  "boring",
  "confusing",
  "disappointing",
  "hate",
  "issue",
  "problem",
  "sad",
  "slow",
  "terrible",
  "worse",
];

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .map((token) => token.trim())
    .filter((token) => token && !STOP_WORDS.has(token) && token.length > 2);
}

function countMatches(text, words) {
  const normalized = String(text || "").toLowerCase();
  return words.reduce(
    (count, word) => count + (normalized.includes(word) ? 1 : 0),
    0
  );
}

function summarizeComments(comments = []) {
  if (!Array.isArray(comments) || comments.length === 0) {
    return {
      summary:
        "No comments were found for this post, so there is nothing to summarize yet.",
      stats: {
        totalComments: 0,
        positiveSignals: 0,
        negativeSignals: 0,
        averageLength: 0,
      },
      topKeywords: [],
      topCommenters: [],
      highlights: [],
    };
  }

  const keywordCounts = new Map();
  const commenterCounts = new Map();
  let totalLength = 0;
  let positiveSignals = 0;
  let negativeSignals = 0;

  for (const comment of comments) {
    const text = String(comment.text || "");
    totalLength += text.length;
    positiveSignals += countMatches(text, POSITIVE_WORDS);
    negativeSignals += countMatches(text, NEGATIVE_WORDS);

    tokenize(text).forEach((token) => {
      keywordCounts.set(token, (keywordCounts.get(token) || 0) + 1);
    });

    if (comment.username) {
      commenterCounts.set(
        comment.username,
        (commenterCounts.get(comment.username) || 0) + 1
      );
    }
  }

  const topKeywords = [...keywordCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([keyword, count]) => ({ keyword, count }));

  const topCommenters = [...commenterCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([username, count]) => ({ username, count }));

  const highlights = [...comments]
    .sort((a, b) => (b.like_count || 0) - (a.like_count || 0))
    .slice(0, 3)
    .map((comment) => ({
      username: comment.username || "unknown",
      text: comment.text || "",
      likeCount: comment.like_count || 0,
    }));

  const averageLength = Math.round(totalLength / comments.length);
  const tone =
    positiveSignals > negativeSignals
      ? "mostly positive"
      : negativeSignals > positiveSignals
      ? "mixed with some negative feedback"
      : "mostly neutral";

  const keywordLine =
    topKeywords.length > 0
      ? `Common themes include ${topKeywords
          .map((item) => item.keyword)
          .join(", ")}.`
      : "There are no strong repeated keywords yet.";

  return {
    summary: `There are ${comments.length} comments on this post, and the overall tone looks ${tone}. ${keywordLine}`,
    stats: {
      totalComments: comments.length,
      positiveSignals,
      negativeSignals,
      averageLength,
    },
    topKeywords,
    topCommenters,
    highlights,
  };
}

module.exports = {
  summarizeComments,
};
