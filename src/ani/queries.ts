// Everything juhilog ever asks AniList.
const CARD = `id type format status episodes chapters volumes season seasonYear startDate { year } averageScore isAdult isFavourite siteUrl genres title { userPreferred } coverImage { large } nextAiringEpisode { airingAt episode }`;
const ENTRY = `id mediaId status score(format: $format) progress progressVolumes repeat private notes updatedAt createdAt startedAt { year month day } completedAt { year month day }`;
const USER = `id name siteUrl avatar { large }`;
const ACTIVITY = `__typename
  ... on ListActivity { id createdAt status progress siteUrl replyCount likeCount isLiked user { ${USER} } media { id type title { userPreferred } coverImage { large } isAdult } }
  ... on TextActivity { id createdAt text siteUrl replyCount likeCount isLiked user { ${USER} } }`;
const STATS = `count meanScore minutesWatched episodesWatched chaptersRead volumesRead genres(limit: 6, sort: COUNT_DESC) { genre count }`;

export const QUERIES = {
  viewer: `query { Viewer { ${USER} bannerImage unreadNotificationCount options { displayAdultContent } mediaListOptions { scoreFormat } statistics { anime { ${STATS} } manga { ${STATS} } }
    favourites { anime(perPage: 20) { nodes { ${CARD} } } manga(perPage: 20) { nodes { ${CARD} } } characters(perPage: 20) { nodes { id name { userPreferred } image { large } siteUrl } } } } }`,
  lists: `query ($user: Int, $format: ScoreFormat) {
    anime: MediaListCollection(userId: $user, type: ANIME) { lists { name isCustomList entries { ${ENTRY} media { ${CARD} } } } }
    manga: MediaListCollection(userId: $user, type: MANGA) { lists { name isCustomList entries { ${ENTRY} media { ${CARD} } } } } }`,
  // Tags are bulky, so only the wheel asks for them.
  tags: `query ($user: Int) {
    anime: MediaListCollection(userId: $user, type: ANIME) { lists { entries { media { id tags { name rank isMediaSpoiler isAdult } } } } }
    manga: MediaListCollection(userId: $user, type: MANGA) { lists { entries { media { id tags { name rank isMediaSpoiler isAdult } } } } } }`,
  media: `query ($id: Int, $format: ScoreFormat) { Media(id: $id) { ${CARD} description(asHtml: false) duration source bannerImage popularity favourites startDate { year month day } endDate { year month day } studios(isMain: true) { nodes { name } }
    mediaListEntry { ${ENTRY} } trailer { id site } externalLinks { id site url type }
    relations { edges { relationType(version: 2) node { ${CARD} } } } characters(sort: [ROLE, RELEVANCE], perPage: 12) { edges { role node { id name { userPreferred } image { large } siteUrl } } }
    recommendations(sort: RATING_DESC, perPage: 12) { nodes { mediaRecommendation { ${CARD} } } } } }`,
  browse: `query ($page: Int, $search: String, $type: MediaType, $sort: [MediaSort], $genres: [String], $format: MediaFormat, $season: MediaSeason, $year: Int, $status: MediaStatus, $after: FuzzyDateInt, $before: FuzzyDateInt, $adult: Boolean) {
    Page(page: $page, perPage: 24) { pageInfo { hasNextPage } media(search: $search, type: $type, sort: $sort, genre_in: $genres, format: $format, season: $season, seasonYear: $year, status: $status, startDate_greater: $after, startDate_lesser: $before, isAdult: $adult) { ${CARD} } } }`,
  feed: `query ($page: Int, $following: Boolean, $user: Int, $talk: Boolean) { Page(page: $page, perPage: 25) { pageInfo { hasNextPage } activities(isFollowing: $following, userId: $user, hasRepliesOrTypeText: $talk, type_in: [TEXT, ANIME_LIST, MANGA_LIST], sort: ID_DESC) { ${ACTIVITY} } } }`,
  replies: `query ($id: Int) { Page(perPage: 50) { activityReplies(activityId: $id) { id createdAt text likeCount isLiked user { ${USER} } } } }`,
  bell: `query ($page: Int, $reset: Boolean) { Page(page: $page, perPage: 30) { pageInfo { hasNextPage } notifications(resetNotificationCount: $reset) { __typename
    ... on AiringNotification { id createdAt episode contexts media { ${CARD} } }
    ... on FollowingNotification { id createdAt context user { ${USER} } }
    ... on ActivityMessageNotification { id createdAt context user { ${USER} } message { siteUrl } }
    ... on ActivityMentionNotification { id createdAt context activityId user { ${USER} } }
    ... on ActivityReplyNotification { id createdAt context activityId user { ${USER} } }
    ... on ActivityReplySubscribedNotification { id createdAt context activityId user { ${USER} } }
    ... on ActivityLikeNotification { id createdAt context activityId user { ${USER} } }
    ... on ActivityReplyLikeNotification { id createdAt context activityId user { ${USER} } }
    ... on ThreadCommentReplyNotification { id createdAt context user { ${USER} } thread { siteUrl } }
    ... on ThreadCommentMentionNotification { id createdAt context user { ${USER} } thread { siteUrl } }
    ... on ThreadCommentLikeNotification { id createdAt context user { ${USER} } thread { siteUrl } }
    ... on ThreadLikeNotification { id createdAt context user { ${USER} } thread { siteUrl } }
    ... on RelatedMediaAdditionNotification { id createdAt context media { ${CARD} } }
    ... on MediaDataChangeNotification { id createdAt context media { ${CARD} } } } } }`,
  save: `mutation ($id: Int, $mediaId: Int, $format: ScoreFormat, $status: MediaListStatus, $score: Float, $progress: Int, $progressVolumes: Int, $repeat: Int, $private: Boolean, $notes: String, $startedAt: FuzzyDateInput, $completedAt: FuzzyDateInput) {
    SaveMediaListEntry(id: $id, mediaId: $mediaId, status: $status, score: $score, progress: $progress, progressVolumes: $progressVolumes, repeat: $repeat, private: $private, notes: $notes, startedAt: $startedAt, completedAt: $completedAt) { ${ENTRY} media { ${CARD} } } }`,
  drop: `mutation ($id: Int) { DeleteMediaListEntry(id: $id) { deleted } }`,
  love: `mutation ($anime: Int, $manga: Int) { ToggleFavourite(animeId: $anime, mangaId: $manga) { anime(perPage: 1) { nodes { id } } } }`,
  like: `mutation ($id: Int, $type: LikeableType) { ToggleLikeV2(id: $id, type: $type) { __typename } }`,
  say: `mutation ($text: String) { SaveTextActivity(text: $text) { __typename id createdAt text siteUrl replyCount likeCount isLiked user { ${USER} } } }`,
  answer: `mutation ($id: Int, $text: String) { SaveActivityReply(activityId: $id, text: $text) { id createdAt text likeCount isLiked user { ${USER} } } }`,
  unsay: `mutation ($id: Int) { DeleteActivity(id: $id) { deleted } }`,
} as const;
