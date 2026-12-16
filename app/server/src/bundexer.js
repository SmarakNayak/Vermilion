import { renderContent, POOL_SIZE } from './puppeteer';
import db from './db';
import { getTxStatus } from './mempool';
// Configuration - use local address in production or fall back to external URL
const isProd = process.env.NODE_ENV === 'production';
const apiBaseUrl = isProd ? 'http://127.0.0.1:80' : 'https://blue.vermilion.place';


// Rows fetched per query, and how many finished renders may wait behind a slow one before
// new renders pause (bounds memory)
const FETCH_SIZE = POOL_SIZE * 5;
const MAX_UNSAVED = POOL_SIZE * 10;

const bundexer = {
  shouldStop: false,
  stopped: true,
  offset: 0, // next sequence number to save; everything before it is saved

  async renderRow(row) {
    const url = `${apiBaseUrl}/content/${row.id}`;
    const renderedContent = await renderContent(url);
    return { id: row.id, sequence_number: row.sequence_number, content: renderedContent.buffer, content_type: 'image/png', render_status: renderedContent.renderStatus };
  },

  // Save the finished renders at the front of unsaved, stopping at the first unfinished one,
  // so the resume point (MAX(sequence_number)) never passes a render that hasn't finished
  async saveFinished(unsaved) {
    let count = 0;
    while (count < unsaved.length && unsaved[count].rendered !== null) count++;
    if (count === 0) return;
    const t0 = performance.now();
    const finished = unsaved.splice(0, count).map(entry => entry.rendered);
    await db.bulkInsertBun(finished);
    this.offset = Number(finished[finished.length - 1].sequence_number) + 1;
    console.log(`Saved ${count} renders up to ${this.offset - 1} in ${(performance.now() - t0).toFixed(0)} ms`);
  },

  // Keep every browser busy: start a render whenever one finishes, instead of waiting for a
  // whole batch. Returns when stopped, and throws after saving what it can if a render fails.
  async renderContinuously() {
    let next = this.offset; // next sequence number to fetch
    const queue = [];       // fetched rows waiting for a browser
    const unsaved = [];     // started renders in sequence order: { row, rendered }
    const inFlight = new Set();
    let failure = null;

    while (!this.shouldStop && failure === null) {
      if (queue.length === 0) {
        const rows = await db.getInscriptionsToRender(FETCH_SIZE, next);
        if (rows.length > 0) {
          queue.push(...rows);
          next = Number(rows[rows.length - 1].sequence_number) + 1;
        }
      }
      while (queue.length > 0 && inFlight.size < POOL_SIZE && unsaved.length < MAX_UNSAVED) {
        const entry = { row: queue.shift(), rendered: null };
        unsaved.push(entry);
        const render = this.renderRow(entry.row)
          .then(rendered => { entry.rendered = rendered; })
          .catch(err => { failure ??= err; })
          .finally(() => inFlight.delete(render));
        inFlight.add(render);
      }
      await this.saveFinished(unsaved);
      if (inFlight.size > 0) await Promise.race(inFlight);
      else if (queue.length === 0) await Bun.sleep(1000); // caught up
    }

    await Promise.all(inFlight);
    await this.saveFinished(unsaved);
    if (failure !== null) throw failure;
  },

  async runRenderLoop() {
    this.offset = await db.getStartingOffset(true);
    while (!this.shouldStop) {
      try {
        await this.renderContinuously();
      } catch (err) {
        console.warn(`Error in main loop, waiting a minute before retrying from ${this.offset}`, err);
        await Bun.sleep(50000);
      }
    }
  },

  async runTxMonitorLoop() {
    while (!this.shouldStop) {
      try {
        let boostsToMonitor = await db.getBoostsToMonitor();
        let sweepsToMonitor = await db.getSweepsToMonitor();
        if (boostsToMonitor.length === 0 && sweepsToMonitor.length === 0) {
          await Bun.sleep(1000);
          continue;
        }

        for (let boost of boostsToMonitor) {
          let boostTime = new Date(boost.timestamp).getTime();
          let fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
          if (boost.commit_tx_status === 'pending') {
            let txStatus = await getTxStatus(boost.commit_tx_id, boost.network);
            if (txStatus ==='confirmed') {
              await db.updateBoost(boost.boost_id, {
                commit_tx_status: 'confirmed'
              });
            }
            if (txStatus ==='not_found' && boostTime < fiveMinutesAgo) {
              await db.updateBoost(boost.boost_id, {
                commit_tx_status: 'not_found'
              });
            }
          }
          if (boost.reveal_tx_status === 'pending') {
            let txStatus = await getTxStatus(boost.reveal_tx_id, boost.network);
            if (txStatus ==='confirmed') {
              await db.updateBoost(boost.boost_id, {
                reveal_tx_status: 'confirmed'
              });
            }
            if (txStatus ==='not_found' && boostTime < fiveMinutesAgo) {
              await db.updateBoost(boost.boost_id, {
                reveal_tx_status: 'not_found'
              });
            }
          }
        }
        for (let sweep of sweepsToMonitor) {
          let sweepTime = new Date(sweep.timestamp).getTime();
          let fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
          if (sweep.sweep_tx_status === 'pending') {
            let txStatus = await getTxStatus(sweep.sweep_tx_id, sweep.network);
            if (txStatus ==='confirmed') {
              await db.updateSweep(sweep.broadcast_sweep_id, {
                sweep_tx_status: 'confirmed'
              });
            }
            if (txStatus ==='not_found' && sweepTime < fiveMinutesAgo) {
              await db.updateSweep(sweep.broadcast_sweep_id, {
                sweep_tx_status: 'not_found'
              });
            }
          }
        }
        
        await Bun.sleep(60000);
      } catch (err) {
        console.warn('Error in tx monitor loop, waiting a minute', err);
        await Bun.sleep(60000);
      }
    }
  },
  
  // Main loop
  async runBundexer() {
    this.stopped = false;
    await Promise.all([
      this.runRenderLoop(),
      this.runTxMonitorLoop()
    ]);
    this.stopped = true;
  },

  async stopBundexer() {
    this.shouldStop = true;
    while (!this.stopped) {
      await Bun.sleep(100);
    }
  }
}

export default bundexer;