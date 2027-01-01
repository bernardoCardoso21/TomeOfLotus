'use client';

import { useState } from 'react';
import { gamePips } from '@/lib/game-pips';
import type { ListRecord } from '@/server/record';
import { RefreshResults } from './RefreshResults';

export function RecordTable({
  records,
  canRefresh,
}: {
  /** The current list first. */
  records: ListRecord[];
  canRefresh: boolean;
}) {
  const current = records[0];
  const [pickedId, setPickedId] = useState(current?.listId);
  if (!current) {
    return (
      <div className="record">
        <div className="record-head">
          <h2 id="record">Record</h2>
        </div>
        <p className="muted">No deck yet.</p>
        {canRefresh && (
          <p className="muted">
            Add a decklist to a section to see its record.
          </p>
        )}
      </div>
    );
  }
  const shown = records.find((r) => r.listId === pickedId) ?? current;

  return (
    <div className="record">
      <div className="record-head">
        <h2 id="record">Record</h2>
        <p className="muted">Current list: {current.name}</p>
        {canRefresh && (
          <RefreshResults key={shown.listId} listId={shown.listId} />
        )}
      </div>
      {records.length > 1 && (
        <div className="record-list">
          <label htmlFor="record-list">List</label>
          <select
            id="record-list"
            value={shown.listId}
            onChange={(event) => setPickedId(event.target.value)}
          >
            {records.map(({ listId, label }) => (
              <option key={listId} value={listId}>
                {listId === current.listId ? `${label} (current)` : label}
              </option>
            ))}
          </select>
        </div>
      )}
      {!shown.isFetched && (
        <p className="muted">Results have not been fetched yet.</p>
      )}
      <div className="record-rows">
        <table aria-labelledby="record">
          <thead className="visually-hidden">
            <tr>
              <th scope="col">Hero</th>
              <th scope="col">W-L</th>
            </tr>
          </thead>
          <tbody>
            {shown.rows.map(({ heroId, hero, wins, losses }) => (
              <tr
                key={heroId}
                className={wins + losses === 0 ? 'muted' : undefined}
              >
                <th scope="row">{hero}</th>
                <td>
                  <GamePips wins={wins} losses={losses} />
                  {`${wins}-${losses}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GamePips({ wins, losses }: { wins: number; losses: number }) {
  const { won, lost } = gamePips(wins, losses);
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: won + lost }, (_, index) => (
        <i key={index} className={index < won ? 'won' : 'lost'} />
      ))}
    </span>
  );
}
