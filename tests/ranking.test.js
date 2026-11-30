const test = require('node:test');
const assert = require('node:assert/strict');

function sortQueue(entries) {
  return [...entries].sort((a, b) => a.priorityRank - b.priorityRank
    || a.joinedAt.localeCompare(b.joinedAt)
    || a.id - b.id);
}

test('queue ordering is priority first, then FIFO, then stable id', () => {
  const q = [
    {id:3,priorityRank:2,joinedAt:'2026-01-01T10:00:00.000Z'},
    {id:2,priorityRank:1,joinedAt:'2026-01-01T10:02:00.000Z'},
    {id:1,priorityRank:1,joinedAt:'2026-01-01T10:01:00.000Z'},
    {id:4,priorityRank:2,joinedAt:'2026-01-01T10:00:00.000Z'}
  ];
  assert.deepEqual(sortQueue(q).map(x=>x.id), [1,2,3,4]);
});

test('equal-priority entries preserve join-time FIFO', () => {
  const q=[
    {id:11,priorityRank:4,joinedAt:'2026-01-01T12:00:00.000Z'},
    {id:10,priorityRank:4,joinedAt:'2026-01-01T11:59:00.000Z'}
  ];
  assert.deepEqual(sortQueue(q).map(x=>x.id),[10,11]);
});
