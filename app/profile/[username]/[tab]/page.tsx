import { auth } from "@/auth";
import { accountOr404 } from "@/libs/sds-server";
import { sdsApi } from "@/libs/sds";
import ProfilePage from "../../(site)/ProfilePage";

/**
 * The profile feed endpoints, by tab. The server renders the first page of the
 * requested one so the HTML a crawler receives contains real post cards and
 * links instead of an empty shell — the profile used to be ~90 words with five
 * links, which is why Google crawled profiles and declined to index them.
 */
const TAB_FEED_APIS: Record<string, string> = {
  blog: "getAccountBlog",
  posts: "getPostsByAuthor",
  friends: "getAccountFriendsFeed",
  comments: "getCommentsByAuthor",
  replies: "getCommentsByParentAuthor",
};

async function page({
  params,
}: {
  params: Promise<{ username: string; tab: string }>;
}) {
  const { username, tab } = await params;
  const session = await auth();
  const observer = session?.user?.name ?? "steem";
  const activeTab = (tab ?? "blog").toLowerCase();
  const apiPath = `${TAB_FEED_APIS[activeTab] ?? TAB_FEED_APIS.blog}/${username}`;

  const [account, initialFeed] = await Promise.all([
    // Shares the layout's read: `accountOr404` is request-cached, so a profile
    // view is still one account call no matter how many components ask.
    accountOr404(username, session?.user?.name),
    sdsApi
      .getFeedByApiPath(apiPath, observer, 16, 0)
      .catch(() => [] as Feed[]),
  ]);

  return (
    <ProfilePage
      key={"profile"}
      account={account}
      initialFeed={initialFeed}
      initialApiPath={apiPath}
    />
  );
}

export default page;
