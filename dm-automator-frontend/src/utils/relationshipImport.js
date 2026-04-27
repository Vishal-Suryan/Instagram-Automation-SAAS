function normalizeUsername(value = "") {
  const normalized = String(value || "").trim().replace(/^@+/, "");

  if (!normalized) {
    return "";
  }

  const match = normalized.match(/[A-Za-z0-9._]+/g);
  const candidate = match ? match.join("") : "";

  if (!candidate || !/[A-Za-z0-9]/.test(candidate)) {
    return "";
  }

  return candidate;
}

function getUsernameFromHref(href = "") {
  const normalizedHref = String(href || "").trim();

  if (!normalizedHref) {
    return "";
  }

  try {
    const url = normalizedHref.startsWith("http")
      ? new URL(normalizedHref)
      : new URL(normalizedHref, "https://www.instagram.com");
    const pathSegments = url.pathname.split("/").filter(Boolean);
    return normalizeUsername(pathSegments.pop() || "");
  } catch (_error) {
    const fallback = normalizedHref.replace(/[?#].*$/, "").replace(/\/+$/, "");
    return normalizeUsername(fallback.split("/").filter(Boolean).pop() || "");
  }
}

function createRelationshipEntry(username, href = "") {
  const normalizedUsername = normalizeUsername(username);

  if (!normalizedUsername) {
    return null;
  }

  return {
    username: normalizedUsername,
    href: href && String(href).trim()
      ? href
      : `https://www.instagram.com/${normalizedUsername}/`,
  };
}

function extractLinksFromHtml(htmlText) {
  const matches = [...String(htmlText || "").matchAll(/href="([^"]+)"/gi)];

  return matches
    .map((match) => match[1])
    .filter(Boolean)
    .map((href) => createRelationshipEntry(getUsernameFromHref(href), href))
    .filter(Boolean);
}

function extractEntriesFromJson(payload) {
  const root = Array.isArray(payload) ? payload : [payload];
  const results = [];

  const visit = (value) => {
    if (!value) {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }

    if (typeof value !== "object") {
      return;
    }

    if (Array.isArray(value.string_list_data) && value.string_list_data.length) {
      value.string_list_data.forEach((item) => {
        const href = item.href || item.value;
        const username = href ? getUsernameFromHref(href) : normalizeUsername(item.value);
        const entry = createRelationshipEntry(username, href);

        if (entry) {
          results.push(entry);
        }
      });
    }

    Object.values(value).forEach(visit);
  };

  root.forEach(visit);
  return results;
}

export { normalizeUsername, getUsernameFromHref };

export async function parseRelationshipFile(file) {
  const text = await file.text();
  const extension = file.name.toLowerCase().split(".").pop();

  let entries = [];

  if (extension === "json") {
    entries = extractEntriesFromJson(JSON.parse(text));
  } else if (extension === "html" || extension === "htm") {
    entries = extractLinksFromHtml(text);
  } else {
    throw new Error("Unsupported file type. Use Instagram export JSON or HTML.");
  }

  const deduped = [...new Map(entries.map((entry) => [entry.username, entry])).values()]
    .sort((a, b) => a.username.localeCompare(b.username));

  return deduped;
}

export function buildRelationshipReport(followers, following) {
  const followersMap = new Map(followers.map((entry) => [entry.username, entry]));
  const followingMap = new Map(following.map((entry) => [entry.username, entry]));

  const notFollowingBack = following.filter(
    (entry) => !followersMap.has(entry.username)
  );
  const fansOnly = followers.filter((entry) => !followingMap.has(entry.username));
  const mutuals = following.filter((entry) => followersMap.has(entry.username));

  return {
    followersCount: followers.length,
    followingCount: following.length,
    notFollowingBack,
    fansOnly,
    mutuals,
  };
}
