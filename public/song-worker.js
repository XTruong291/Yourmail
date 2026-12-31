// Nén nhạc ở luồng riêng để trang vẫn mượt
import { encode } from './song.js';
onmessage = e => {
  const job = encode(e.data);
  for (let r = job.next(); ; r = job.next()) { if (r.done) { postMessage({ data: r.value }, [r.value.buffer]); break; } postMessage({ part: r.value }); }
};
