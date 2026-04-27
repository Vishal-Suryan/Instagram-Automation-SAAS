function toNumber(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function calculatePostScore(post) {
  const likes = toNumber(post.like_count);
  const comments = toNumber(post.comments_count);

  return likes + comments * 3;
}

export function analyzePostPerformance(posts = []) {
  const rankedPosts = [...posts]
    .map((post) => ({
      ...post,
      performanceScore: calculatePostScore(post),
    }))
    .sort((a, b) => b.performanceScore - a.performanceScore);

  return {
    topPerforming: rankedPosts.slice(0, 3),
    lowPerforming: [...rankedPosts].reverse().slice(0, 3),
    rankedPosts,
  };
}
