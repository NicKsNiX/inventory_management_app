//dd
import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Divider,
  Grid,
  Stack,
  FormControl,
  OutlinedInput,
  InputAdornment,
  IconButton,
  Alert,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  Drawer,
  Tooltip
} from '@mui/material';
import { SearchNormal1, ScanBarcode } from 'iconsax-reactjs';
import SwitchCameraIcon from '@mui/icons-material/SwitchCamera';
import { API_BASE_URL } from '../../config';
import { BrowserMultiFormatReader } from '@zxing/browser';

function limitAndTrim(str, max = 25) {
  if (!str) return '';
  const s = String(str);
  return s.length > max ? s.slice(0, max).trim() : s.trim();
}

export default function InventoryInformation() {
  const [searchValue, setSearchValue] = useState('');
  const inputRef = useRef(null);

  // scanner states / refs (added)
  const [scanDrawerOpen, setScanDrawerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const videoRef = useRef(null);
  const codeReaderRef = useRef(null);
  const scanHandledRef = useRef(false);
  const startSeqRef = useRef(0);
  const lastScannedRef = useRef({ value: '', time: 0 });
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const currentStreamRef = useRef(null);
  const closingRef = useRef(false);

  const [items, setItems] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // focus search input when entering page
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const fetchItems = async (rawQuery) => {
    console.log('fetchItems', { rawQuery });
    const query = limitAndTrim(rawQuery); // trim + limit
    setHasSearched(true);
    setError('');
    setItems([]);

    if (!query) {
      setError('กรุณากรอกคำค้นหา (รหัสชิ้นส่วน/ที่เก็บ)');
      return;
    }

    setLoading(true);
    try {
      const url = `${API_BASE_URL}/inventoryInformation?search=${encodeURIComponent(query)}`;
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      const data = await res.json();
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e?.message || 'เกิดข้อผิดพลาดในการดึงข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      fetchItems(searchValue);
    }
  };

  const sanitizeScanText = (t) => {
    const s = String(t || '').trim();
    // remove control chars and limit length
    return s.replace(/[\u0000-\u001F\u007F]+/g, '').slice(0, 64);
  };

  const startScan = async (deviceIdParam, currentSeq) => {
    try {
      stopScan();
    } catch (e) {
      /* ignore */
    }

    console.log('startScan', { deviceIdParam, currentSeq, startSeq: startSeqRef.current, scanning });

    setScanError('');
    setScanning(true);
    scanHandledRef.current = false;

    // defensive reader ctor
    const ReaderCtor =
      BrowserMultiFormatReader && BrowserMultiFormatReader.default ? BrowserMultiFormatReader.default : BrowserMultiFormatReader;
    try {
      codeReaderRef.current = new ReaderCtor();
    } catch (initErr) {
      setScanError('Scanner initialization failed');
      setScanning(false);
      return;
    }

    const devsAll = await BrowserMultiFormatReader.listVideoInputDevices();
    // prefer back-facing cameras only
    const backOnly = (devsAll || []).filter(
      (d) =>
        (d.label || '').toLowerCase().includes('back') ||
        (d.label || '').toLowerCase().includes('environment') ||
        (d.label || '').toLowerCase().includes('rear')
    );
    const devs = backOnly.length ? backOnly : devsAll || [];
    setDevices(devs || []);
    if (!devs || !devs.length) {
      setScanError('ไม่พบกล้อง');
      setScanning(false);
      return;
    }

    let deviceIdToUse = deviceIdParam || selectedDeviceId || devs[0].deviceId;
    const backCam = devs.find(
      (d) => (d.label || '').toLowerCase().includes('back') || (d.label || '').toLowerCase().includes('environment')
    );

    if (!selectedDeviceId && !deviceIdParam && backCam) deviceIdToUse = backCam.deviceId;
    setSelectedDeviceId(deviceIdToUse);

    // Try to acquire a back-facing stream via facingMode first (improves iOS/Samsung behavior).
    let acquiredStream = null;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: 'environment' } } });
        } catch (e1) {
          try {
            acquiredStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          } catch (e2) {
            acquiredStream = null;
          }
        }
      }
    } catch (e) {
      acquiredStream = null;
    }

    // If we acquired a stream, attach it to the video element and let ZXing decode from that video element.
    if (acquiredStream) {
      try {
        currentStreamRef.current = acquiredStream;
        if (videoRef.current) {
          try { videoRef.current.setAttribute('playsinline', ''); } catch {}
          try { videoRef.current.setAttribute('webkit-playsinline', 'true'); } catch {}
          try { videoRef.current.muted = true; } catch {}
          try { videoRef.current.srcObject = acquiredStream; } catch {}
          try { await videoRef.current.play(); } catch (e) { /* ignore play errors */ }
        }

        // prefer decodeFromVideoElement if available so reader uses the already-attached stream
        if (codeReaderRef.current && typeof codeReaderRef.current.decodeFromVideoElement === 'function') {
          try {
            codeReaderRef.current.decodeFromVideoElement(videoRef.current, async (result, err) => {
              if (currentSeq !== startSeqRef.current) return;
              if (!result || scanHandledRef.current) return;

              // immediate mark to prevent concurrent handlers
              scanHandledRef.current = true;
              const text = result.getText?.() ?? String(result);
              const clean = sanitizeScanText(text);

              // dedupe same value within short window
              const now = Date.now();
              if (clean === lastScannedRef.current.value && now - lastScannedRef.current.time < 3000) {
                return;
              }
              lastScannedRef.current = { value: clean, time: now };

              try { codeReaderRef.current?.reset?.(); } catch {}
              try { stopScan(); } catch {}
              if (clean) {
                setSearchValue(clean);
                await fetchItems(clean);
              }
              setScanning(false);
              setScanDrawerOpen(false);
            });
            // reader started decoding from the existing element
            return;
          } catch (e) {
            // fall through to decodeFromVideoDevice fallback
            console.warn('decodeFromVideoElement failed, falling back', e);
          }
        }
      } catch (e) {
        console.warn('attach acquiredStream failed', e);
      }
    }

    // fallback to previous decodeFromVideoDevice behavior (use deviceId)
    const onDecode = async (result, err) => {
      if (currentSeq !== startSeqRef.current) return;
      if (!result || scanHandledRef.current) return;

      // mark immediately and dedupe
      scanHandledRef.current = true;
      const text = result.getText?.() ?? String(result);
      const clean = sanitizeScanText(text);
      const now = Date.now();
      if (clean === lastScannedRef.current.value && now - lastScannedRef.current.time < 3000) {
        return;
      }
      lastScannedRef.current = { value: clean, time: now };

      console.log('inventoryInformation: decoded', result);
      try { codeReaderRef.current?.reset?.(); } catch {}
      try { stopScan(); } catch {}
      if (clean) {
        setSearchValue(clean);
        await fetchItems(clean);
      }
      setScanning(false);
      setScanDrawerOpen(false);
      return;
    };

    try {
      if (!codeReaderRef.current || typeof codeReaderRef.current.decodeFromVideoDevice !== 'function') {
        throw new Error('Reader missing decodeFromVideoDevice');
      }
      codeReaderRef.current.decodeFromVideoDevice(deviceIdToUse, videoRef.current, onDecode);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setScanError(err?.message || 'Scan failed to start');
        setScanning(false);
      }
    }

    // keep ref to active stream so stopScan can always stop it
    setTimeout(() => {
      try {
        const s = videoRef.current?.srcObject;
        if (s?.getTracks) currentStreamRef.current = s;
      } catch {}
    }, 300);
  };

  const switchCamera = async () => {
    if (!devices || devices.length < 2) return;
    const idx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
    const next = devices[(idx + 1) % devices.length] ?? devices[0];
    const nextId = next.deviceId;
    setSelectedDeviceId(nextId);
    try {
      try {
        stopScan();
      } catch (e) {}
      // small delay then start on next camera
      setTimeout(() => startScan(), 300);
    } catch (err) {
      console.warn('switchCamera failed', err);
      setScanError(err?.message || 'Switch camera failed');
    }
  };

  const stopScan = () => {
    // robustly stop reader + all media tracks and clear video element
    try {
      // clear ZXing reader / decoder
      const reader = codeReaderRef.current;
      if (reader) {
        try {
          if (typeof reader.reset === 'function') reader.reset();
        } catch (e) { /* ignore */ }
        try {
          if (typeof reader.stopContinuousDecode === 'function') reader.stopContinuousDecode();
        } catch (e) { /* ignore */ }
        try {
          if (typeof reader.stop === 'function') reader.stop();
        } catch (e) { /* ignore */ }
        try {
          if (typeof reader.close === 'function') reader.close();
        } catch (e) { /* ignore */ }
      }
    } catch (err) {
      console.warn('stopScan reader error', err);
    } finally {
      codeReaderRef.current = null;
    }

    // stop any active stream and all tracks (try both stored ref and video.srcObject)
    try {
      const s = currentStreamRef.current || videoRef.current?.srcObject;
      if (s && typeof s.getTracks === 'function') {
        try {
          s.getTracks().forEach((t) => {
            try { t.stop(); } catch (e) { /* ignore */ }
          });
        } catch (e) {
          console.warn('stopScan stopTracks failed', e);
        }
      }
    } catch (err) {
      console.warn('stopScan stream error', err);
    }

    // clear video element to ensure camera is released
    try {
      if (videoRef.current) {
        try { videoRef.current.pause(); } catch (e) { /* ignore */ }
        try { videoRef.current.srcObject = null; } catch (e) { /* ignore */ }
        try { videoRef.current.removeAttribute('src'); } catch (e) { /* ignore */ }
        try { videoRef.current.load?.(); } catch (e) { /* ignore */ }
      }
    } catch (err) {
      console.warn('stopScan cleanup video element failed', err);
    }

    currentStreamRef.current = null;
    scanHandledRef.current = false;
    setScanning(false);
    setScanError('');
    // Do not bump startSeqRef here — session token is controlled where scans are intentionally started.
  };

  useEffect(() => {
    return () => stopScan();
  }, []);

  const handleScanClick = () => {
    // bump session token to invalidate previous decoders
    startSeqRef.current = (startSeqRef.current || 0) + 1;
    const mySeq = startSeqRef.current;

    // clear and stop any previous session immediately (important so camera closes right away)
    try {
      stopScan();
    } catch (e) {
      /* ignore */
    }
    try {
      inputRef?.current?.blur();
    } catch {}

    // reset UI/state
    setSearchValue('');
    setScanError('');
    scanHandledRef.current = false;
    setScanDrawerOpen(true);

    // start camera after drawer animation
    setTimeout(() => startScan(undefined, mySeq), 300);
  };

  const closeScanner = () => {
    if (closingRef.current) return;
    closingRef.current = true;

    // close UI immediately
    setScanDrawerOpen(false);

    // stop camera immediately so it doesn't persist after drawer closed
    try {
      stopScan();
    } catch (e) {
      console.warn('closeScanner stopScan failed', e);
    }

    // small delay to avoid race conditions with play()/pause on some browsers
    setTimeout(() => {
      closingRef.current = false;
    }, 250);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 1 }, maxWidth: 980 }}>
      <Typography variant="h3" sx={{ mb: 2, fontWeight: 700 }}>
        Inventory Information
      </Typography>

      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
        <Box sx={{ width: '100%' }}>
          <FormControl sx={{ width: { xs: '100%', md: 420 } }}>
            <OutlinedInput
              id="inventory-search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyDown={handleKeyDown}
              startAdornment={
                <InputAdornment position="start" sx={{ mr: -0.5 }}>
                  <SearchNormal1 size={16} />
                </InputAdornment>
              }
              placeholder="Scan tag inventory"
              sx={{ '& .MuiOutlinedInput-input': { p: 1.5 } }}
              inputRef={inputRef}
              inputProps={{ 'aria-label': 'search inventory' }}
            />
          </FormControl>
        </Box>

        <Tooltip title="Switch Camera" arrow>
          <IconButton
            sx={{
              backgroundColor: 'secondary.main',
              color: 'white',
              '&:hover': { backgroundColor: 'secondary.dark' }
            }}
            onClick={handleScanClick}
            aria-label="open-camera"
          >
            {scanning ? <CircularProgress size={22} /> : <ScanBarcode size={26} />}
          </IconButton>
        </Tooltip>
      </Stack>

      <Drawer
        anchor="bottom"
        open={scanDrawerOpen}
        onClose={closeScanner}
        PaperProps={{ sx: { height: '80vh', borderRadius: '16px 16px 0 0', overflow: 'hidden' } }}
      >
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Box
            sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'primary.main', color: 'white' }}
          >
            <Typography variant="h6">Scan QR/Barcode</Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <Tooltip title="Switch Camera">
                <span>
                  <IconButton
                    onClick={switchCamera}
                    disabled={!devices || devices.length < 2}
                    sx={{ color: 'white' }}
                    aria-label="switch-camera"
                  >
                    <SwitchCameraIcon />
                  </IconButton>
                </span>
              </Tooltip>
              <Button onClick={closeScanner} color="inherit">
                Close
              </Button>
            </Box>
          </Box>
          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', bgcolor: 'black' }}>
            <Box
              sx={{ width: '100%', height: '100%', position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
            >
              <video ref={videoRef} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted playsInline />
            </Box>
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                /* fade from opaque at bottom to transparent at ~70% height */
                background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.0) 70%)',
                pointerEvents: 'none',
                zIndex: 2
              }}
            />

            {/* transparent window by using a centered box that clears the mask visually */}
            <Box
              sx={{
                position: 'absolute',
                width: { xs: '78%', md: '60%' },
                height: { xs: '38%', md: '48%' },
                background: 'transparent',
                /* keep window visually clear (no full-area shadow so gradient shows through) */
                boxShadow: 'none',
                borderRadius: 2,
                border: '1px solid rgba(255,255,255,0.06)',
                pointerEvents: 'none',
                zIndex: 3
              }}
            />

            {/* four corner brackets */}
            {['tl', 'tr', 'bl', 'br'].map((pos) => {
              const common = {
                position: 'absolute',
                width: 28,
                height: 28,
                borderColor: 'rgba(255,255,255,0.95)',
                borderStyle: 'solid',
                pointerEvents: 'none',
                zIndex: 4
              };
              if (pos === 'tl')
                return (
                  <Box
                    key={pos}
                    sx={{
                      ...common,
                      left: '11%',
                      top: '31%',
                      borderRightWidth: 0,
                      borderBottomWidth: 0,
                      borderLeftWidth: 2,
                      borderTopWidth: 2,
                      borderRadius: 0
                    }}
                  />
                );
              if (pos === 'tr')
                return (
                  <Box
                    key={pos}
                    sx={{
                      ...common,
                      right: '11%',
                      top: '31%',
                      borderLeftWidth: 0,
                      borderBottomWidth: 0,
                      borderRightWidth: 2,
                      borderTopWidth: 2,
                      borderRadius: 0
                    }}
                  />
                );
              if (pos === 'bl')
                return (
                  <Box
                    key={pos}
                    sx={{
                      ...common,
                      left: '11%',
                      bottom: '31%',
                      borderRightWidth: 0,
                      borderTopWidth: 0,
                      borderLeftWidth: 2,
                      borderBottomWidth: 2,
                      borderRadius: 0
                    }}
                  />
                );
              return (
                <Box
                  key={pos}
                  sx={{
                    ...common,
                    right: '11%',
                    bottom: '31%',
                    borderLeftWidth: 0,
                    borderTopWidth: 0,
                    borderRightWidth: 2,
                    borderBottomWidth: 2,
                    borderRadius: 0
                  }}
                />
              );
            })}

            {/* pulsing red laser line */}
            <Box
              sx={{
                position: 'absolute',
                left: '50%',
                width: { xs: '72%', md: '56%' },
                height: 3,
                background: 'linear-gradient(90deg, rgba(255,0,0,0) 0%, rgba(255,0,0,0.95) 50%, rgba(255,0,0,0) 100%)',
                transform: 'translateX(-50%) translateY(-2px)',
                pointerEvents: 'none',
                zIndex: 5,
                boxShadow: '0 0 18px rgba(255,0,0,0.45)',
                animation: 'laserPulse 1.6s ease-in-out infinite'
              }}
            />

            {scanError && (
              <Typography color="error" sx={{ p: 2, textAlign: 'center' }}>
                {scanError}
              </Typography>
            )}
            <style>{`
                        @keyframes laserPulse {
                          0% { transform: translateX(-50%) translateY(-40%); opacity: 0.0; }
                          10% { opacity: 0.95; }
                          50% { transform: translateX(-50%) translateY(0%); opacity: 0.95; }
                          90% { opacity: 0.95; }
                          100% { transform: translateX(-50%) translateY(40%); opacity: 0.0; }
                        }
                      `}</style>
          </Box>
        </Box>
      </Drawer>

      {!loading && !hasSearched && !error && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Please scan tag inventory
        </Alert>
      )}

      {!!error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {hasSearched && !loading && items.length === 0 && !error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Data not found
        </Alert>
      )}

      {/* results */}
      {items.map((it) => {
        const code = limitAndTrim(it.code);
        return (
          <Paper key={code} elevation={1} sx={{ mb: 2 }}>
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  Warehouse
                </Typography>
                <Typography variant="body1" sx={{ mt: 0.5 }}>
                  {it.warehouse || '-'}
                </Typography>
              </Box>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  Item cd
                </Typography>
                <Typography variant="body1" sx={{ mt: 0.5 }}>
                  {code}
                </Typography>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  Total
                </Typography>
                <Typography variant="body1" sx={{ mt: 0.5, fontWeight: 700 }}>
                  {it.total ?? 0}
                </Typography>
              </Box>
            </Box>

            <Divider />

            <Box sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <Grid item xs={8}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                    Location
                  </Typography>
                </Grid>
                <Grid item xs={4} sx={{ textAlign: 'right' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                    Qty
                  </Typography>
                </Grid>
              </Box>

              {Array.isArray(it.details) &&
                it.details.map((d, idx) => (
                  <Box
                    key={`${code}-${d.location}-${idx}`}
                    sx={{ py: 0.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}
                  >
                    <Grid item xs={8}>
                      <Typography variant="body2">{d.location || '-'}</Typography>
                    </Grid>
                    <Grid item xs={4} sx={{ textAlign: 'right' }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {d.qty ?? 0}
                      </Typography>
                    </Grid>
                  </Box>
                ))}
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}
