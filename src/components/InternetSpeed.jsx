import React, { useEffect, useState, useRef } from 'react';
import { Box, Typography, IconButton, CircularProgress } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
// import RefreshIcon from '@mui/icons-material/Refresh';

// default test file (small image in your project)
const DEFAULT_TEST_URL = '/src/assets/images/IMS.png';
const DEFAULT_INTERVAL = 10000; // ms

export default function InternetSpeed() {
  const [speedMbps, setSpeedMbps] = useState(null);
  const [latencyMs, setLatencyMs] = useState(null);
  const [testing, setTesting] = useState(false);
  const timerRef = useRef(null);

  const handleRefreshClick = () => {
        window.location.reload();

  }
  const runTest = async () => {
    window.location.reload();
    // setTesting(true);
    // try {
    //   // Prefer Network Information API if available (gives approximate downlink Mbps)
    //   const nav = navigator;
    //   // some browsers expose navigator.connection.downlink (Mbps)
    //   const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
    //   if (conn && typeof conn.downlink === 'number') {
    //     setSpeedMbps(Number(conn.downlink.toFixed(2)));
    //     // try to get RTT if available
    //     if (typeof conn.rtt === 'number') setLatencyMs(Math.round(conn.rtt));
    //     setTesting(false);
    //     return;
    //   }

    //   // Otherwise perform a simple download + latency test using a cached-busted URL
    //   const url = `${testUrl}?_=${Date.now()}`;
    //   const controller = new AbortController();
    //   const timeout = setTimeout(() => controller.abort(), 15000);

    //   // measure latency (time to first byte / fetch completion)
    //   const start = performance.now();
    //   const resp = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    //   const firstByte = performance.now();
    //   const blob = await resp.blob();
    //   const end = performance.now();
    //   clearTimeout(timeout);

    //   const bytes = blob.size || 0;
    //   const durationSec = Math.max((end - firstByte) / 1000, 0.001); // measure download time (after first byte)
    //   const latency = Math.round(firstByte - start);
    //   const mbps = bytes > 0 ? ((bytes * 8) / durationSec) / 1_000_000 : null; // Mbps

    //   if (mbps !== null && Number.isFinite(mbps)) setSpeedMbps(Number(mbps.toFixed(2)));
    //   else setSpeedMbps(null);
    //   setLatencyMs(latency);
    // } catch (err) {
    //   setSpeedMbps(null);
    //   setLatencyMs(null);
    // } finally {
    //   setTesting(false);
    // }
  };

  // useEffect(() => {
  //   // initial run
  //   runTest();

  //   // periodic runs
  //   timerRef.current = setInterval(runTest, interval);
  //   return () => {
  //     clearInterval(timerRef.current);
  //   };
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [testUrl, interval]);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      {/* <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 120 }}>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {testing ? (
            <CircularProgress size={16} />
          ) : (
            <Typography variant="body2" sx={{ fontWeight: 600 , color: speedMbps !== null && speedMbps < 5 ? 'error.main' : 'text.primary' }}>
              {speedMbps !== null ? `${speedMbps} Mbps  /` : '—'}
            </Typography>
          )}
          <Typography variant="caption" color="text.secondary">
            {latencyMs !== null ? `${latencyMs} ms` : ''}
          </Typography>
        </Box>
      </Box> */}
      <IconButton size="small" onClick={handleRefreshClick} aria-label="refresh speed">
        <RefreshIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}

//navbargod