import type { RecordView } from '@/server/record';
import { RefreshResults } from './RefreshResults';

export function RecordTable({
  record,
  canRefresh,
}: {
  record: RecordView;
  canRefresh: boolean;
}) {
  return (
    <div className="record">
      <div className="record-head">
        <h2 id="record">Record</h2>
        <p className="muted">Current list: {record.listName}</p>
        {canRefresh && <RefreshResults listId={record.listId} />}
      </div>
      {!record.isFetched && (
        <p className="muted">Results have not been fetched yet.</p>
      )}
      <div className="record-rows">
        <table aria-labelledby="record">
          <thead>
            <tr>
              <th scope="col">Hero</th>
              <th scope="col">W-L</th>
            </tr>
          </thead>
          <tbody>
            {record.rows.map(({ heroId, hero, wins, losses }) => (
              <tr
                key={heroId}
                className={wins + losses === 0 ? 'muted' : undefined}
              >
                <th scope="row">{hero}</th>
                <td>{`${wins}-${losses}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
