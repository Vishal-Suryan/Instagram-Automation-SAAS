import React, { useEffect, useState } from "react";
import { Download, FileText, Image, RefreshCw, UserRound } from "lucide-react";
import { instagramAPI } from "../services/api";
import {
  buildRelationshipReport,
  parseRelationshipFile,
} from "../utils/relationshipImport";
import { analyzePostPerformance } from "../utils/postPerformance";

const SUMMARY_PROMPT_PRESETS = [
  {
    label: "Crisp",
    value:
      "Give a very crisp short summary. If the comments are few, keep it to 1-2 lines.",
  },
  {
    label: "Themes",
    value: "Summarize the key themes and overall sentiment in short bullets.",
  },
  {
    label: "Actionable",
    value:
      "Summarize the comments and tell me the top audience request plus 2 practical next actions.",
  },
];

const InstagramPanel = ({ setError }) => {
  const [loading, setLoading] = useState(false);
  const [account, setAccount] = useState(null);
  const [posts, setPosts] = useState([]);
  const [selectedPost, setSelectedPost] = useState(null);
  const [downloadResult, setDownloadResult] = useState(null);
  const [commentSummary, setCommentSummary] = useState(null);
  const [activeAction, setActiveAction] = useState("");
  const [useAISummary, setUseAISummary] = useState(false);
  const [summaryPrompt, setSummaryPrompt] = useState("");
  const [followersImport, setFollowersImport] = useState([]);
  const [followingImport, setFollowingImport] = useState([]);
  const [relationshipReport, setRelationshipReport] = useState(null);
  const [importingType, setImportingType] = useState("");
  const [performanceReport, setPerformanceReport] = useState(null);

  useEffect(() => {
    loadInstagramData();
    loadRelationshipImports();
  }, []);

  useEffect(() => {
    if (followersImport.length === 0 && followingImport.length === 0) {
      setRelationshipReport(null);
      return;
    }

    setRelationshipReport(
      buildRelationshipReport(followersImport, followingImport)
    );
  }, [followersImport, followingImport]);

  useEffect(() => {
    if (posts.length === 0) {
      setPerformanceReport(null);
      return;
    }

    setPerformanceReport(analyzePostPerformance(posts));
  }, [posts]);

  const loadInstagramData = async () => {
    try {
      setLoading(true);
      const [accountResponse, postsResponse] = await Promise.all([
        instagramAPI.getAccount(),
        instagramAPI.getPosts(),
      ]);

      const nextPosts = postsResponse.data.data;
      setAccount(accountResponse.data.data);
      setPosts(nextPosts);

      if (selectedPost) {
        const updatedPost = nextPosts.find((post) => post.id === selectedPost.id);
        setSelectedPost(updatedPost || null);
      }
    } catch (err) {
      console.error("Error loading Instagram data:", err);
      setError(
        err.response?.data?.error ||
          "Failed to load Instagram account data from the backend."
      );
    } finally {
      setLoading(false);
    }
  };

  const loadRelationshipImports = async () => {
    try {
      const response = await instagramAPI.getRelationships();
      const data = response.data.data || {};
      setFollowersImport(Array.isArray(data.followers) ? data.followers : []);
      setFollowingImport(Array.isArray(data.following) ? data.following : []);
    } catch (err) {
      console.error("Error loading relationship imports:", err);
      setError(
        err.response?.data?.error ||
          "Failed to load saved followers/following data."
      );
    }
  };

  const downloadPost = async (post) => {
    try {
      setActiveAction(`download-${post.id}`);
      setDownloadResult(null);
      const response = await instagramAPI.downloadPost(post.id);
      setDownloadResult(response.data.data);
      setSelectedPost(post);
    } catch (err) {
      console.error("Error downloading post:", err);
      setError(
        err.response?.data?.error || "Failed to download the selected post."
      );
    } finally {
      setActiveAction("");
    }
  };

  const summarizePostComments = async (post) => {
    try {
      setActiveAction(`summary-${post.id}`);
      setCommentSummary(null);
      const response = await instagramAPI.summarizeComments(post.id, {
        useAI: useAISummary,
        prompt: summaryPrompt,
      });
      setCommentSummary(response.data.data);
      setSelectedPost(post);
    } catch (err) {
      console.error("Error summarizing comments:", err);
      setError(
        err.response?.data?.error ||
          "Failed to summarize comments for the selected post."
      );
    } finally {
      setActiveAction("");
    }
  };

  const importRelationshipFile = async (event, type) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      setImportingType(type);
      const entries = await parseRelationshipFile(file);

      if (type === "followers") {
        setFollowersImport(entries);
      } else {
        setFollowingImport(entries);
      }

      await instagramAPI.saveRelationship(type, entries);
    } catch (err) {
      console.error("Error importing relationship file:", err);
      setError(
        err.response?.data?.error ||
          err.message ||
          "Failed to import Instagram export file."
      );
    } finally {
      setImportingType("");
      event.target.value = "";
    }
  };

  const renderRelationshipList = (title, entries, emptyMessage) => (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-3">{title}</h3>
      {entries.length > 0 ? (
        <div className="space-y-2 max-h-80 overflow-auto">
          {entries.map((entry) => (
            <div
              key={entry.username}
              className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
            >
              <span className="text-sm font-medium text-gray-900">
                @{entry.username}
              </span>
              <a
                href={entry.href}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-purple-600 hover:text-purple-700"
              >
                Open in Instagram
              </a>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-gray-500">{emptyMessage}</p>
      )}
    </div>
  );

  const renderPerformanceList = (title, postsList, accentClasses) => (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-3">{title}</h3>
      {postsList.length > 0 ? (
        <div className="space-y-3">
          {postsList.map((post) => (
            <div
              key={`${title}-${post.id}`}
              className={`rounded-xl border p-4 ${accentClasses}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-gray-900 line-clamp-2">
                    {post.caption || "No caption"}
                  </p>
                  <div className="flex gap-3 mt-2 text-xs text-gray-600">
                    <span>{post.like_count || 0} likes</span>
                    <span>{post.comments_count || 0} comments</span>
                    <span>Score {post.performanceScore}</span>
                  </div>
                </div>
                {post.permalink && (
                  <a
                    href={post.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-purple-600 hover:text-purple-700 flex-shrink-0"
                  >
                    Open
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-gray-500">No post data available yet.</p>
      )}
    </div>
  );

  const renderGeminiSummary = () => {
    if (!commentSummary?.aiSummary) {
      return null;
    }

    const sections = commentSummary.aiSummary.sections || [];
    const cleanDisplayText = (value = "") =>
      String(value)
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/\*(.*?)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .trim();

    return (
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50 via-white to-cyan-50 p-5 shadow-sm space-y-4">
        <div className="border-b border-teal-100 pb-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-700">
            Gemini Summary
          </p>
          <p className="text-xs text-teal-600 mt-1">
            Model: {commentSummary.aiSummary.model}
          </p>
        </div>

        {sections.length > 0 ? (
          <div className="grid gap-3">
            {sections.map((section) => (
              <div
                key={section.title}
                className="rounded-xl border border-white/80 bg-white/90 p-4"
              >
                <h4 className="text-sm font-semibold text-gray-900 mb-3">
                  {cleanDisplayText(section.title)}
                </h4>
                <div className="space-y-2">
                  {section.items.map((item, index) => (
                    <div
                      key={`${section.title}-${index}`}
                      className="flex gap-2 items-start"
                    >
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-teal-500 flex-shrink-0"></span>
                      <p className="text-sm leading-6 text-gray-700">
                        {cleanDisplayText(item)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm leading-6 text-gray-700 whitespace-pre-wrap">
            {cleanDisplayText(commentSummary.aiSummary.summary)}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Instagram Tools</h2>
          <p className="text-sm text-gray-500">
            View account details, browse posts, download media, and summarize
            comments.
          </p>
        </div>
        <button
          onClick={loadInstagramData}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
        >
          <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          Refresh Instagram
        </button>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-4 bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-pink-100 text-pink-700 p-3 rounded-xl">
              <UserRound size={20} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Account</h3>
              <p className="text-sm text-gray-500">Connected Instagram profile</p>
            </div>
          </div>

          {loading && !account ? (
            <div className="text-center py-8 text-gray-400">
              <RefreshCw className="animate-spin mx-auto mb-2" size={32} />
              <p>Loading account...</p>
            </div>
          ) : account ? (
            <div className="space-y-4">
              {account.profile_picture_url && (
                <img
                  src={account.profile_picture_url}
                  alt={account.username}
                  className="w-20 h-20 rounded-full object-cover border border-gray-200"
                />
              )}
              <div>
                <p className="text-xl font-semibold text-gray-900">
                  {account.name || account.username}
                </p>
                <p className="text-sm text-gray-500">@{account.username}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-gray-500">Followers</p>
                  <p className="font-semibold text-gray-900">
                    {account.followers_count ?? "-"}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-gray-500">Following</p>
                  <p className="font-semibold text-gray-900">
                    {account.follows_count ?? "-"}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-gray-500">Posts</p>
                  <p className="font-semibold text-gray-900">
                    {account.media_count ?? "-"}
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-gray-500">Account ID</p>
                  <p className="font-semibold text-gray-900 break-all">
                    {account.id}
                  </p>
                </div>
              </div>
              {account.biography && (
                <p className="text-sm text-gray-600 whitespace-pre-wrap">
                  {account.biography}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No Instagram data loaded yet.</p>
          )}
        </div>

        <div className="col-span-8 space-y-6">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="bg-orange-100 text-orange-700 p-3 rounded-xl">
                <Image size={20} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Recent Posts
                </h3>
                <p className="text-sm text-gray-500">
                  Select a post to download media or summarize comments
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {posts.map((post) => {
                const previewUrl = post.media_url || post.thumbnail_url;
                return (
                  <div
                    key={post.id}
                    className={`rounded-xl border p-4 ${
                      selectedPost?.id === post.id
                        ? "border-purple-300 bg-purple-50"
                        : "border-gray-200 bg-gray-50"
                    }`}
                  >
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={post.caption || post.id}
                        className="w-full h-48 object-cover rounded-lg mb-3"
                      />
                    ) : (
                      <div className="w-full h-48 rounded-lg mb-3 bg-gray-200 flex items-center justify-center text-gray-500">
                        No preview
                      </div>
                    )}
                    <p className="text-sm text-gray-900 font-medium line-clamp-3">
                      {post.caption || "No caption"}
                    </p>
                    <div className="text-xs text-gray-500 flex gap-3 mt-2">
                      <span>{post.media_type}</span>
                      <span>{post.comments_count || 0} comments</span>
                      <span>{post.like_count || 0} likes</span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-3">
                      <button
                        onClick={() => setSelectedPost(post)}
                        className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-100"
                      >
                        Select
                      </button>
                      <button
                        onClick={() => downloadPost(post)}
                        disabled={activeAction === `download-${post.id}`}
                        className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 disabled:opacity-50"
                      >
                        {activeAction === `download-${post.id}`
                          ? "Downloading..."
                          : "Download"}
                      </button>
                      <button
                        onClick={() => summarizePostComments(post)}
                        disabled={activeAction === `summary-${post.id}`}
                        className="px-3 py-1.5 bg-pink-600 text-white rounded-lg text-sm hover:bg-pink-700 disabled:opacity-50"
                      >
                        {activeAction === `summary-${post.id}`
                          ? "Summarizing..."
                          : "Summarize"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-indigo-100 text-indigo-700 p-3 rounded-xl">
                  <Download size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Downloaded Files
                  </h3>
                  <p className="text-sm text-gray-500">Latest saved media</p>
                </div>
              </div>

              {downloadResult ? (
                <div className="space-y-3">
                  {downloadResult.files.map((file) => (
                    <div
                      key={file.filePath}
                      className="rounded-lg border border-gray-200 bg-gray-50 p-3"
                    >
                      <p className="text-sm font-medium text-gray-900">
                        {file.fileName}
                      </p>
                      <a
                        href={file.downloadUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm text-purple-600 hover:text-purple-700 break-all"
                      >
                        {file.downloadUrl}
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  Download a post to see the saved files here.
                </p>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-teal-100 text-teal-700 p-3 rounded-xl">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Comment Summary
                  </h3>
                  <p className="text-sm text-gray-500">Summary for one post</p>
                </div>
              </div>

              <div className="space-y-3 mb-4">
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={useAISummary}
                    onChange={(event) => setUseAISummary(event.target.checked)}
                  />
                  Use Gemini summary
                </label>
                {useAISummary && selectedPost?.comments_count > 0 && selectedPost.comments_count < 10 && (
                  <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-700">
                    Fewer than 10 comments detected. Gemini will automatically use a shorter, crisper summary style.
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {SUMMARY_PROMPT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSummaryPrompt(preset.value)}
                      className="px-3 py-1.5 rounded-full border border-gray-300 bg-white text-xs font-medium text-gray-700 hover:border-purple-300 hover:text-purple-700"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={summaryPrompt}
                  onChange={(event) => setSummaryPrompt(event.target.value)}
                  rows={4}
                  placeholder="Optional custom prompt, for example: Give a crisp 2-line summary with the main vibe."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400 outline-none text-sm resize-none"
                />
              </div>

              {commentSummary ? (
                <div className="space-y-4">
                  {commentSummary.aiSummary ? (
                    renderGeminiSummary()
                  ) : commentSummary.aiError ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <p className="text-xs font-medium text-amber-700 mb-1">
                        Gemini summary unavailable
                      </p>
                      <p className="text-sm text-gray-700">
                        {commentSummary.aiError}
                      </p>
                      <p className="text-sm text-gray-600 mt-2">
                        Showing the built-in local summary instead.
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-700">
                      {commentSummary.summary}
                    </p>
                  )}
                  {!commentSummary.aiSummary && (
                    <p className="text-sm text-gray-700">
                      {commentSummary.summary}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-gray-500">Comments</p>
                      <p className="font-semibold text-gray-900">
                        {commentSummary.stats.totalComments}
                      </p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-gray-500">Avg Length</p>
                      <p className="font-semibold text-gray-900">
                        {commentSummary.stats.averageLength}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {commentSummary.topKeywords.map((item) => (
                      <span
                        key={item.keyword}
                        className="px-3 py-1 bg-teal-50 text-teal-700 rounded-full text-xs"
                      >
                        {item.keyword} ({item.count})
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  Select a post and summarize its comments to see insights.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="col-span-12 bg-white rounded-xl shadow-sm p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-violet-100 text-violet-700 p-3 rounded-xl">
              <FileText size={20} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                Followers and Following Import
              </h3>
              <p className="text-sm text-gray-500">
                Import Instagram export files to compare followers and following.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <label className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4 cursor-pointer hover:border-purple-300">
              <p className="text-sm font-medium text-gray-900">Import Followers</p>
              <p className="text-xs text-gray-500 mt-1">
                Upload `followers_1.json` or the matching HTML export file.
              </p>
              <p className="text-xs text-purple-600 mt-2">
                Loaded: {followersImport.length} accounts
              </p>
              <input
                type="file"
                accept=".json,.html,.htm"
                className="hidden"
                onChange={(event) => importRelationshipFile(event, "followers")}
              />
            </label>

            <label className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-4 cursor-pointer hover:border-purple-300">
              <p className="text-sm font-medium text-gray-900">Import Following</p>
              <p className="text-xs text-gray-500 mt-1">
                Upload `following.json` or the matching HTML export file.
              </p>
              <p className="text-xs text-purple-600 mt-2">
                Loaded: {followingImport.length} accounts
              </p>
              <input
                type="file"
                accept=".json,.html,.htm"
                className="hidden"
                onChange={(event) => importRelationshipFile(event, "following")}
              />
            </label>
          </div>

          {importingType && (
            <p className="text-sm text-gray-500">
              Importing {importingType} export...
            </p>
          )}

          {relationshipReport ? (
            <div className="grid grid-cols-4 gap-3 text-sm">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-gray-500">Followers</p>
                <p className="font-semibold text-gray-900">
                  {relationshipReport.followersCount}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-gray-500">Following</p>
                <p className="font-semibold text-gray-900">
                  {relationshipReport.followingCount}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-gray-500">Don't Follow Back</p>
                <p className="font-semibold text-gray-900">
                  {relationshipReport.notFollowingBack.length}
                </p>
              </div>
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-gray-500">Mutuals</p>
                <p className="font-semibold text-gray-900">
                  {relationshipReport.mutuals.length}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              Import both followers and following exports to compare them.
            </p>
          )}
        </div>
      </div>

      {performanceReport && (
        <div className="grid grid-cols-2 gap-6">
          {renderPerformanceList(
            "Top Performing Posts",
            performanceReport.topPerforming,
            "border-emerald-200 bg-emerald-50"
          )}
          {renderPerformanceList(
            "Low Performing Posts",
            performanceReport.lowPerforming,
            "border-amber-200 bg-amber-50"
          )}
        </div>
      )}

      {relationshipReport && (
        <div className="grid grid-cols-3 gap-6">
          {renderRelationshipList(
            "Followers List",
            followersImport,
            "Import a followers export file to see this list."
          )}
          {renderRelationshipList(
            "Following List",
            followingImport,
            "Import a following export file to see this list."
          )}
          {renderRelationshipList(
            "Following Who Don't Follow Back",
            relationshipReport.notFollowingBack,
            "Everyone in your imported following list follows you back."
          )}
        </div>
      )}
    </div>
  );
};

export default InstagramPanel;
