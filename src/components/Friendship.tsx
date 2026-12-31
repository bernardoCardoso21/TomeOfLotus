import {
  acceptRequestAction,
  requestFriendAction,
} from '@/app/actions/friends';
import type { FriendState } from '@/server/friends';
import { FriendAction } from './FriendAction';

export function Friendship({
  userId,
  state,
}: {
  userId: string;
  state: FriendState;
}) {
  switch (state) {
    case 'none':
      return (
        <FriendAction
          key={state}
          label="Add friend"
          action={requestFriendAction.bind(null, userId)}
        />
      );
    case 'sent':
      return (
        <button type="button" disabled>
          Request sent
        </button>
      );
    case 'received':
      return (
        <FriendAction
          key={state}
          label="Accept request"
          action={acceptRequestAction.bind(null, userId)}
        />
      );
    case 'friends':
      return <p className="muted">You are friends</p>;
  }
}
