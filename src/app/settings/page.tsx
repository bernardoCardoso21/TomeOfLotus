import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  acceptRequestAction,
  declineRequestAction,
  removeFriendAction,
} from '@/app/actions/friends';
import { FriendAction } from '@/components/FriendAction';
import { SiteHeader } from '@/components/SiteHeader';
import { listFriends } from '@/server/friends';
import { getViewer } from '@/server/viewer';

export default async function SettingsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect('/');
  const { requests, friends } = await listFriends(viewer.id);

  return (
    <>
      <SiteHeader viewer={viewer} />
      <main className="page">
        <h1>Settings</h1>
        <section aria-labelledby="friend-requests">
          <h2 id="friend-requests">Friend requests</h2>
          {requests.length === 0 ? (
            <p className="muted">No requests waiting.</p>
          ) : (
            <ul className="row-list">
              {requests.map(({ id, username }) => (
                <li key={id}>
                  <Link href={`/u/${username}`}>{username}</Link>
                  <FriendAction
                    label="Accept"
                    name={`Accept ${username}`}
                    action={acceptRequestAction.bind(null, id)}
                  />
                  <FriendAction
                    label="Decline"
                    name={`Decline ${username}`}
                    action={declineRequestAction.bind(null, id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="friends">
          <h2 id="friends">Friends</h2>
          {friends.length === 0 ? (
            <p className="muted">
              No friends yet. Open someone&apos;s profile to add them.
            </p>
          ) : (
            <ul className="row-list">
              {friends.map(({ id, username }) => (
                <li key={id}>
                  <Link href={`/u/${username}`}>{username}</Link>
                  <FriendAction
                    label="Remove"
                    name={`Remove ${username}`}
                    action={removeFriendAction.bind(null, id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
