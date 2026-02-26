//time sddddddd
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Grid,
  Stack,
  Box,
  FormControl,
  OutlinedInput,
  InputAdornment,
  IconButton,
  Typography,
  Button,
  Tooltip,
  Select,
  MenuItem,
  Drawer
} from '@mui/material';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { SearchNormal1, ScanBarcode } from 'iconsax-reactjs';
import { CheckCircle, XCircle } from 'lucide-react';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import { API_BASE_URL } from '../../config';
import ChecklistRtlIcon from '@mui/icons-material/ChecklistRtl';
// scanner UI: re-add scan button only (icon import below)
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import { width } from '@mui/system';
import { CircularProgress } from '@mui/material';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
export default function manageInventoryTag({ selectedItem = null, onClose = null } = {}) {
  const [searchValue, setSearchValue] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [location, setLocation] = useState('');
  const [model, setModel] = useState('');
  const [source, setSource] = useState('');
  const [total, setTotal] = useState('');

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [userData, setUserData] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [employee, setEmployee] = useState('');

  const [MitId, setMitId] = useState('');
  const [IidId, setIidId] = useState('');
  const [stockUnit, setStockUnit] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [prevTotal, setPrevTotal] = useState('');

  const [scanDrawerOpen, setScanDrawerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [hasError, setHasError] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerLoading, setScannerLoading] = useState(false);
  const [scannerError, setScannerError] = useState('');

  const [topDrawerOpen, setTopDrawerOpen] = useState(false);
  const [draftData, setDraftData] = useState(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState('');

  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [torchOn, setTorchOn] = useState(false);
  const [count, setCount] = useState(0);
  const [selectedDraftStatus, setSelectedDraftStatus] = useState(null);
  // new: status options for checklist
  const STATUS_OPTIONS = [
    { key: 'all', label: 'All', value: 'all' },
    { key: 'check', label: 'Check', value: '2' },   // show status 2
    { key: 'remain', label: 'Remain', value: '1' }  // show status 1
  ];

  const getStatusColor = (flag) => {
    // adjust colors to match your theme / previous colors if needed
    if (String(flag) === '1') return '#ffffff';
    if (String(flag) === '2') return 'success.main';
    return 'info.main';
  };

  // ==============================
  // 2) REFS
  // ==============================
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const codeReaderRef = useRef(null);
  const currentStreamRef = useRef(null);
  const startSeqRef = useRef(0);
  const scanHandledRef = useRef(false);
  const closingRef = useRef(false);
  const ignoreSelectedItemRef = useRef(false);
  const lastScannedRef = useRef({ value: '', time: 0 });

  // BarcodeDetector / animation handle
  const barcodeDetectorRef = useRef(null);
  const detectorAnimationRef = useRef(null);

  // ==============================
  // 3) CONSTANTS
  // ==============================
  const SCAN_DEBOUNCE_MS = 2000;

  const Transition = React.forwardRef(function Transition(props, ref) {
    return <Slide direction="up" ref={ref} {...props} />;
  });

  const statusMap = useMemo(
    () => ({
      all: { label: 'All', border: 'divider', bg: 'background.paper' },
      2: { label: 'Check', border: 'primary.main', bg: 'rgba(13,71,161,0.06)' },
      1: { label: 'Remain', border: 'info.main', bg: '#ffffff' }, // new "Remain" mapping for status 1
      5: { label: 'Auditor Reject', border: 'warning.main', bg: 'rgba(255,152,0,0.08)' },
      9: { label: 'Confirm', border: 'success.main', bg: 'rgba(56,142,60,0.06)' }
    }),
    []
  );

  // ==============================
  // 4) UTILS
  // ==============================
  const sanitizeTotal = useCallback((raw, unit, { allowTrailingDot = false } = {}) => {
    const s = String(raw ?? '');
    if (s === '') return '';
    const u = String(unit ?? '').toLowerCase();

    if (u.includes('pcs') || u === 'pcs') {
      const digits = s.replace(/[^\d-]/g, '');
      const n = parseInt(digits, 10);
      return Number.isNaN(n) ? '' : String(n);
    } else {
      let cleaned = s.replace(',', '.').replace(/[^0-9.-]/g, '');
      const parts = cleaned.split('.');
      if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');

      if (allowTrailingDot && cleaned.endsWith('.')) {
        if (cleaned === '.' || cleaned === '-.') return '';
        return cleaned;
      }
      if (cleaned === '.' || cleaned === '-' || cleaned === '-.') return '';

      const f = parseFloat(cleaned);
      return Number.isNaN(f) ? '' : String(f);
    }
  }, []);

  // ==============================
  // 5) DERIVED / MEMO
  // ==============================
  const group = useMemo(() => userData?.group ?? sessionStorage.getItem('group'), [userData]);

  const groupName = useMemo(() => userData?.groupName ?? sessionStorage.getItem('groupName'), [userData]);

  const hasSearchResult = useMemo(() => Boolean(MitId || partNumber), [MitId, partNumber]);

  const firstDraft = useMemo(() => (Array.isArray(draftData) ? draftData[0] : draftData), [draftData]);

  const draftStatusFlag = useMemo(
    () => String(firstDraft?.iid_status_flag ?? firstDraft?.IidStatusFlag ?? firstDraft?.iid_status ?? '1'),
    [firstDraft]
  );

  const currentStatus = useMemo(() => statusMap[draftStatusFlag] || statusMap['1'], [statusMap, draftStatusFlag]);

  // button order: All, Check (2), Remain (1)
  const statusOrder = useMemo(() => ['all', '2', '1'], []);

  const groupedDrafts = useMemo(
    () =>
      statusOrder.map((flag) => ({
        flag,
        label: statusMap[flag]?.label ?? flag,
        items: Array.isArray(draftData)
          ? draftData.filter((it) => String(it?.iid_status_flag ?? it?.IidStatusFlag ?? it?.iid_status ?? '1') === flag)
          : []
      })),
    [statusOrder, statusMap, draftData]
  );

  const totalCount = useMemo(() => (Array.isArray(draftData) ? draftData.length : draftData ? 1 : 0), [draftData]);

  const normalCount = useMemo(() => {
    if (Array.isArray(draftData)) {
      return draftData.filter((it) => String(it?.iid_status_flag ?? it?.IidStatusFlag ?? it?.iid_status ?? '1') === '1').length;
    }
    return draftData && String(draftData?.iid_status_flag ?? draftData?.IidStatusFlag ?? draftData?.iid_status ?? '1') === '1' ? 1 : 0;
  }, [draftData]);

  // counts per status for the status buttons
  const statusCounts = useMemo(() => {
    const list = Array.isArray(draftData) ? draftData : [];
    const counts = { all: list.length };
    // include the status values you care about
    ['1', '2', '3', '5', '9'].forEach((f) => {
      counts[f] = list.filter((it) => String(it?.iid_status_flag ?? it?.IidStatusFlag ?? it?.iid_status ?? '1') === f).length;
    });
    return counts;
  }, [draftData]);

  // ==============================
  // 6) HANDLERS
  // ==============================

  const handleSearch = useCallback(
    async (value, options = {}) => {
      console.log('console in function handleSearch', { value, options });
      setCount((prev) => prev + 1);

      const trimmedSearchValue = String((value ?? searchValue) || '').trim();
      if (!trimmedSearchValue) {
        try {
          setSearchValue('');
        } catch {}
        return alertAndClose({ icon: 'warning', title: 'Missing Item', text: 'Please insert an item.' });
      }

      // clear previous error state before attempting a new search
      setHasError(false);

      const currentEmployee = resolveEmployee();
      if (!currentEmployee) {
        try {
          setSearchValue('');
        } catch {}
        return alertAndClose({
          icon: 'warning',
          title: 'ยังไม่พบรหัสพนักงาน',
          text: 'ระบบกำลังโหลดข้อมูลผู้ใช้ กรุณาลองใหม่อีกครั้ง'
        });
      }

      try {
        const response = await fetch(`${API_BASE_URL}/getInventoryInfo?item_cd=${encodeURIComponent(trimmedSearchValue)}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        });

        let payload = null;
        try {
          payload = await response.json();
        } catch (e) {}

        if (!response.ok) {
          const msg =
            payload?.message ||
            payload?.error ||
            (response.status === 404 ? 'Inventory not found' : response.status === 400 ? 'Bad request' : `Status ${response.status}`);
          throw new Error(msg);
        }

        const data = payload;

        // ===== rule checks =====
        if (groupName === 'Auditor' && String(data.iid_status_flag) === '1') {
          return alertAndClose({ icon: 'warning', title: 'Manager not check', text: 'Please wait for manager check.' });
        }
        if (groupName === 'Auditor' && String(data.iid_status_flag) !== '2') {
          return alertAndClose({ icon: 'warning', title: 'Cannot manage this item', text: 'This item may be confirmed or adjusted.' });
        }
        // console.log('manageInventoryTag handleSearch', { groupName, currentEmployee, mit_check_by: data.mit_check_by });
        if (groupName === 'Manager' && data.mit_check_by !== currentEmployee) {
          return alertAndClose({ icon: 'warning', title: 'Manager cannot check this item', text: 'Please try another item.' });
        }
        if (groupName === 'Manager' && String(data.iid_status_flag) === '5') {
          return alertAndClose({
            icon: 'warning',
            title: 'This Item Waiting for Re-confirm',
            text: 'Please Confirm this Item In Menu Re-confirm.'
          });
        }
        console.log('manageInventoryTag handleSearch post check',  groupName, data.iid_status_flag );
        if (groupName === 'Manager' && String(data.iid_status_flag) === '9') {
          return alertAndClose({
            icon: 'warning',
            title: 'This Item Is Confirmed',
            text: 'Please Scan Another Tag.'
          });
        }
        if (groupName === 'Auditor' && String(data.iid_status_flag) === '9') {
          return alertAndClose({
            icon: 'warning',
            title: 'This Item Is Confirmed',
            text: 'Please Scan Another Tag.'
          });
        }

        // ===== set data =====
        if (data) {
          setPartNumber(data.mit_item_code ?? 'No Data');
          setLocation(data.mit_location ?? 'No Data');
          setModel(data.mit_item_model ?? 'No Data');
          setSource(data.mit_source_code ?? 'No Data');

          const unit = data.mit_stock_unit ?? '';
          setStockUnit(unit);
          const rawQty = data.iid_qty != null ? String(data.iid_qty) : '';
          setTotal(sanitizeTotal(rawQty, unit));

          setMitId(data.mit_id ?? '');
          setIidId(data.iid_id ?? '');

          // ensure error flag is cleared so UI sections show
          setHasError(false);
        }
        return data;
      } catch (error) {
        setHasError(true);
        setPartNumber('No Data');
        setLocation('No Data');
        setModel('No Data');
        setSource('No Data');
        setStockUnit('');
        setTotal('');
        setMitId('');
        setIidId('');

        if (!options.fromScan) {
          await alertAndClose({
            icon: 'error',
            title: 'Search failed',
            text: error?.message || 'Please insert a part number.'
          });
        }
        return null;
      } finally {
        try {
          setSearchValue('');
          console.log('handleSearch finally', { inputRefCurrent: !!inputRef.current });
          if (inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select?.();
          }
        } catch {}
      }
    },
    [employee, groupName, sanitizeTotal, searchValue]
  );

  const handleSave = useCallback(async () => {
    const payloadTotal = Number(String(total).trim());
    if (Number.isNaN(payloadTotal)) {
      await Swal.fire({ icon: 'warning', title: 'Invalid value', text: 'please insert value' });
      return;
    }
    const confirm = await Swal.fire({
      title: 'Confirm',
      text: `Insert total: ${total} ?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes',
      cancelButtonText: 'No'
    });
    if (!confirm.isConfirmed) return;

    setIsSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/updateQtyInventory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ total: Number(total), MitId, employee: resolveEmployee(), IidId })
      });
      const data = await response.json();
      if (response.ok) {
        await Swal.fire({
          icon: 'success',
          title: 'Saved',
          text: 'Data saved successfully!!',
          timer: 1000, // 2 วินาที
          timerProgressBar: true, // แถบเวลา
          showConfirmButton: false,
          allowOutsideClick: false,
          allowEscapeKey: false
        });
        setMitId('');
        setPartNumber('');
        setLocation('');
        setModel('');
        setSource('');
        setTotal('');
        if (inputRef.current) {
          inputRef.current.focus();
          try {
            inputRef.current.select();
          } catch {}
        }
      } else {
        await Swal.fire({ icon: 'error', title: 'Save failed', text: 'Failed to save data' });
      }
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'Error', text: error?.message || 'An error occurred while saving data' });
    } finally {
      setIsSaving(false);
    }
  }, [IidId, MitId, employee, total]);

  const handleCorrect = useCallback(async () => {
    const payloadTotal = Number(String(total).trim());
    if (Number.isNaN(payloadTotal)) {
      await Swal.fire({ icon: 'warning', title: 'Invalid value', text: 'Please Insert Value' });
      return;
    }
    const confirm = await Swal.fire({
      title: 'Confirm',
      text: `Confirm total: ${total} ?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes',
      cancelButtonText: 'No'
    });
    if (!confirm.isConfirmed) return;

    setIsSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/insertQtyInventory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ total: Number(total), employee: resolveEmployee(), IidId })
      });
      const data = await response.json();
      if (response.ok) {
        await Swal.fire({
          icon: 'success',
          title: 'Saved',
          text: 'Data saved successfully!',
          timer: 1000, // 2 วินาที
          timerProgressBar: true, // แถบเวลา
          showConfirmButton: false,
          allowOutsideClick: false,
          allowEscapeKey: false
        });
        setMitId('');
        setPartNumber('');
        setLocation('');
        setModel('');
        setSource('');
        setTotal('');
        if (inputRef.current) {
          inputRef.current.focus();
          try {
            inputRef.current.select();
          } catch {}
        }
      } else {
        await Swal.fire({ icon: 'error', title: 'Save failed', text: 'Failed to save data' });
      }
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'Error', text: error?.message || 'An error occurred while saving data' });
    } finally {
      setIsSaving(false);
    }
  }, [IidId, employee, total]);

  const handleSaveCorrect = useCallback(async () => {
    const payloadTotal = Number(String(total).trim());
    if (Number.isNaN(payloadTotal)) {
      await Swal.fire({ icon: 'warning', title: 'Invalid value', text: 'Please Insert Value' });
      return;
    }
    const confirm = await Swal.fire({
      title: 'Confirm',
      text: `Confirm total: ${total} ?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes',
      cancelButtonText: 'No'
    });
    if (!confirm.isConfirmed) return;

    setIsSaving(true);
    try {
      const response = await fetch(`${API_BASE_URL}/insertAdjustQtyInventory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ total: Number(total), employee: resolveEmployee(), IidId })
      });
      const data = await response.json();
      if (response.ok) {
        await Swal.fire({
          icon: 'success',
          title: 'Saved',
          text: 'Data saved successfully!',
          timer: 1000, // 2 วินาที
          timerProgressBar: true, // แถบเวลา
          showConfirmButton: false,
          allowOutsideClick: false,
          allowEscapeKey: false
        });
        setMitId('');
        setPartNumber('');
        setLocation('');
        setModel('');
        setSource('');
        setTotal('');
        if (inputRef.current) {
          inputRef.current.focus();
          try {
            inputRef.current.select();
          } catch {}
        }
      } else {
        await Swal.fire({ icon: 'error', title: 'Save failed', text: 'Failed to save data' });
      }
    } catch (error) {
      await Swal.fire({ icon: 'error', title: 'Error', text: error?.message || 'An error occurred while saving data' });
    } finally {
      setIsSaving(false);
    }
  }, [IidId, employee, total]);

  const handleToggleEdit = useCallback(() => {
    if (!isEditMode) {
      setPrevTotal(total);
      setIsEditMode(true);
    } else {
      setTotal(prevTotal);
      setIsEditMode(false);
    }
  }, [isEditMode, prevTotal, total]);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter') handleSearch();
    },
    [handleSearch]
  );

  const stopScan = useCallback(() => {
    try {
      // DON'T bump startSeqRef here — doing so makes any pending startCamera(mySeq) calls stale.
      // scanHandledRef.current = true; // Prevent new scans immediately
      scanHandledRef.current = true;

      // Stop ZXing reader
      const reader = codeReaderRef.current;
      if (reader) {
        try {
          reader.reset?.();
          reader.stopContinuousDecode?.();
          reader.stop?.();
          reader.close?.();
        } catch (e) {}
      }
      codeReaderRef.current = null;

      // Stop media stream
      const stream = currentStreamRef.current || videoRef.current?.srcObject;
      if (stream?.getTracks) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
        videoRef.current.pause();
      }
      currentStreamRef.current = null;

      // Reset state
      setScanning(false);
      setScanError('');
    } catch (e) {
      console.warn('stopScan failed:', e);
    }
  }, []);

  const closeScanner = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;

    // mark handled to avoid duplicate decode handling
    scanHandledRef.current = true;
    // close UI immediately
    setScanDrawerOpen(false);

    try {
      stopScan();
    } catch (e) {
      console.warn('closeScanner stopScan failed', e);
    }

    // reset other guards slightly after animation.
    setTimeout(() => {
      ignoreSelectedItemRef.current = false;
      closingRef.current = false;
      // Do NOT reset scanHandledRef here so further decodes remain blocked
    }, 250);
  }, [stopScan]);

  const startScan = useCallback(
    async (deviceIdParam, currentSeq) => {
      console.log('startScan', { deviceIdParam, scanning, selectedDeviceId });
      if (scanning) return;

      setScanError('');
      setScanning(true);
      scanHandledRef.current = false;

      try {
        const ReaderCtor =
          BrowserMultiFormatReader && BrowserMultiFormatReader.default ? BrowserMultiFormatReader.default : BrowserMultiFormatReader;

        codeReaderRef.current = new ReaderCtor();

        const onDecode = (result) => {
          console.log('[scan][ZXing] in function on decoded', result);
          // Validate session token to ensure only current scan results are processed
          if (currentSeq !== startSeqRef.current) {
            console.warn('Stale scan result ignored', { result, currentSeq, startSeqRef: startSeqRef.current });
            return;
          }
          if (scanHandledRef.current) {
            console.warn('Duplicate scan ignored', { result });
            return;
          }
          scanHandledRef.current = true;
          console.log('Calling handleSearch for scan result', { value: result.clean || result.raw });
          handleSearch(result.clean || result.raw, { fromScan: true });
        };

        codeReaderRef.current.decodeFromVideoDevice(deviceIdParam, videoRef.current, onDecode);
      } catch (err) {
        console.warn('startScan failed', err);
        setScanError(err?.message || 'Scan failed to start');
        setScanning(false);
      }
    },
    [scanning, selectedDeviceId, handleSearch]
  );

  const alertAndClose = useCallback(
    async (swalOpts) => {
      console.log('[alertAndClose] close BEFORE alert');
      try {
        closeScanner();
      } catch (e) {
        console.warn('closeScanner before alert failed', e);
      }
      try {
        await Swal.fire(swalOpts);
      } catch {}
      try {
        setSearchValue('');
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select?.();
        }
      } catch {}
      return null;
    },
    [closeScanner]
  );

  const switchCamera = useCallback(async () => {
    if (!devices || devices.length < 2) return;
    const idx = devices.findIndex((d) => d.deviceId === selectedDeviceId);
    const next = devices[(idx + 1) % devices.length] ?? devices[0];
    const nextId = next.deviceId;

    try {
      stopScan();
    } catch (e) {
      console.warn('switchCamera stopScan failed', e);
    }
    setSelectedDeviceId(nextId);
    setTimeout(() => {
      startScan(nextId, startSeqRef.current);
    }, 250);
  }, [devices, selectedDeviceId, startScan, stopScan]);

  // ------------------ Simple camera helpers ------------------
  const startCamera = useCallback(
    async (deviceId, currentSeq) => {
      // If this start call is already stale, ignore it
      if (typeof currentSeq !== 'undefined' && currentSeq !== startSeqRef.current) {
        console.warn('startCamera ignored for stale seq', { currentSeq, startSeq: startSeqRef.current });
        return;
      }
      if (scanning) return; // Prevent starting the camera if already scanning
      setScanning(true);
      setScanError('');
      scanHandledRef.current = false;

      try {
        const constraints = { video: {} };
        let deviceIdToUse = deviceId;
        // prefer explicit back camera deviceId when available
        if (!deviceIdToUse && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
          try {
            const list = await navigator.mediaDevices.enumerateDevices();
            const cams = list.filter((d) => d.kind === 'videoinput');
            const back = cams.find(
              (d) => (d.label || '').toLowerCase().includes('back') || (d.label || '').toLowerCase().includes('environment')
            );
            if (back) deviceIdToUse = back.deviceId;
          } catch (e) {
            /* ignore */
          }
        }
        if (deviceIdToUse) constraints.video.deviceId = { exact: deviceIdToUse };
        else constraints.video.facingMode = { ideal: 'environment' };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        currentStreamRef.current = stream;
        if (videoRef.current) {
          try {
            // ensure iOS/Safari gets the right attributes
            videoRef.current.setAttribute('playsinline', '');
            videoRef.current.setAttribute('webkit-playsinline', 'true');
            videoRef.current.muted = true;
            videoRef.current.srcObject = stream;
          } catch {}
          try {
            await videoRef.current.play();
          } catch (e) {
            console.warn('video play failed', e);
          }
        }
        setScanning(true);
        setScanError('');

        // start detection: prefer BarcodeDetector, else ZXing decodeFromStream
        if (window.BarcodeDetector) {
          try {
            // include more formats so Samsung/Safari detectors can catch what you scan
            const formats = ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'data_matrix', 'upc_a', 'upc_e'];
            const detector = new window.BarcodeDetector({ formats });
            barcodeDetectorRef.current = detector;
            const loop = async () => {
              try {
                if (!videoRef.current || videoRef.current.readyState < 2) {
                  detectorAnimationRef.current = requestAnimationFrame(loop);
                  return;
                }
                if (typeof currentSeq !== 'undefined' && currentSeq !== startSeqRef.current) return;
                // debug: log video & stream info on first frame
                if (!detector._loggedStreamInfo) {
                  try {
                    console.log('detector: videoReady', videoRef.current.readyState, {
                      streamTracks: currentStreamRef.current
                        ?.getTracks?.()
                        .map((t) => ({ kind: t.kind, label: t.label, readyState: t.readyState }))
                    });
                  } catch {}
                  detector._loggedStreamInfo = true;
                }
                const results = await detector.detect(videoRef.current);
                if (results && results.length) {
                  const raw = results[0].rawValue || results[0].displayValue || '';
                  if (raw && !scanHandledRef.current) {
                    scanHandledRef.current = true;
                    const clean = String(raw).trim();
                    console.log('[scan][BarcodeDetector] decoded', { raw, clean, ts: Date.now() });
                    try {
                      setSearchValue('');
                      if (inputRef?.current) {
                        try {
                          inputRef.current.value = '';
                          inputRef.current.blur();
                        } catch {}
                      }
                    } catch {}
                    try {
                      await handleSearch(clean, { fromScan: true });
                    } catch (e) {
                      console.warn('handleSearch error', e);
                    }
                    try {
                      await stopScan();
                    } catch (e) {}
                    setScanDrawerOpen(false);
                  }
                }
              } catch (e) {
                console.warn('BarcodeDetector frame error', e);
              }
              detectorAnimationRef.current = requestAnimationFrame(loop);
            };
            detectorAnimationRef.current = requestAnimationFrame(loop);
          } catch (e) {
            console.warn('BarcodeDetector init failed, falling back to ZXing', e);
          }
        }

        // ZXing fallback: dynamic import and try multiple decode entrypoints.
        try {
          const mod = await import('@zxing/browser');
          const ReaderCtor = mod?.BrowserMultiFormatReader || mod?.default || mod;
          if (ReaderCtor) {
            try {
              // prefer decodeFromVideoDevice when available (works with video element)
              const maybeInstance = typeof ReaderCtor === 'function' ? new ReaderCtor() : null;
              codeReaderRef.current = maybeInstance;
              const reader = maybeInstance;

              const handleZXingResult = async (result, err) => {
                try {
                  // If the session token no longer matches, ignore result
                  if (typeof currentSeq !== 'undefined' && currentSeq !== startSeqRef.current) {
                    // console.warn('[ZXing] stale result ignored', { currentSeq, startSeq: startSeqRef.current });
                    return;
                  }
                  // Return immediately if already handled or no result
                  if (!result || scanHandledRef.current) return;

                  // Mark as handled IMMEDIATELY before doing anything else
                  scanHandledRef.current = true;

                  const raw = result?.getText ? result.getText() : String(result);
                  const clean = String(raw || '').trim();
                  if (!clean) return;

                  // Stop everything ASAP
                  try {
                    // 1. Stop the reader first
                    const reader = codeReaderRef.current;
                    if (reader) {
                      try {
                        reader.reset?.();
                        reader.stopContinuousDecode?.();
                        reader.stop?.();
                        reader.close?.();
                      } catch (e) {
                        console.warn('[ZXing] Failed to stop reader:', e);
                      }
                    }
                    codeReaderRef.current = null;

                    // 2. Stop camera stream
                    const stream = currentStreamRef.current || videoRef.current?.srcObject;
                    if (stream?.getTracks) {
                      stream.getTracks().forEach((track) => track.stop());
                    }
                    if (videoRef.current) {
                      videoRef.current.srcObject = null;
                    }
                    currentStreamRef.current = null;

                    // 3. Single log
                    console.log('[scan][ZXing] decoded', { raw, clean, timestamp: Date.now() });

                    // 4. Process result: do NOT put the scanned value into the search input,
                    // clear input DOM/state and call handleSearch immediately.
                    try {
                      setSearchValue('');
                      if (inputRef?.current) {
                        try {
                          inputRef.current.value = '';
                        } catch {}
                        try {
                          inputRef.current.blur();
                        } catch {}
                      }
                    } catch (e) {
                      /* ignore */
                    }

                    try {
                      await handleSearch(clean, { fromScan: true });
                    } catch (e) {
                      console.warn('handleSearch error', e);
                    }

                    // 5. Close UI
                    setScanDrawerOpen(false);
                    setScanning(false);
                  } catch (e) {
                    console.warn('[ZXing] Error in result handler:', e);
                  }
                } catch (e) {
                  console.warn('[ZXing] Error:', e);
                  if (err?.name !== 'NotFoundException') {
                    setScanError(err?.message || String(err));
                  }
                }
              };

              if (reader && typeof reader.decodeFromVideoDevice === 'function') {
                // need a deviceId; use the same back-camera selection we used earlier
                const deviceIdForZX = deviceIdToUse || undefined;
                try {
                  // bind the currentSeq into the reader result handler via wrapper
                  reader.decodeFromVideoDevice(deviceIdForZX, videoRef.current, handleZXingResult);
                } catch (e) {
                  console.warn('[startCamera] decodeFromVideoDevice failed', e);
                }
              } else if (typeof ReaderCtor.decodeFromStream === 'function') {
                // some builds expose a static decodeFromStream on the ctor: (stream, callback)
                try {
                  ReaderCtor.decodeFromStream(stream, handleZXingResult);
                } catch (e) {
                  console.warn('[startCamera] ReaderCtor.decodeFromStream failed', e);
                }
              } else if (reader && typeof reader.decodeFromStream === 'function') {
                // instance method fallback
                try {
                  reader.decodeFromStream(stream, handleZXingResult);
                } catch (e) {
                  console.warn('[startCamera] reader.decodeFromStream failed', e);
                }
              }
            } catch (e) {
              console.warn('[startCamera] ZXing reader failed', e);
            }
          }
        } catch (e) {
          // ignore import failure
        }
      } catch (e) {
        console.warn('startCamera failed', e);
        setScanError(e?.message || 'Cannot access camera');
        setScanning(false);
      }
    },
    [scanning]
  );

  const handleScanClick = useCallback(() => {
    console.log('console in function handleScanClick>', searchValue);

    // invalidate previous scanner callbacks by bumping sequence
    startSeqRef.current = (startSeqRef.current || 0) + 1;
    const mySeq = startSeqRef.current;

    // block any immediate callbacks from previous reader/session
    scanHandledRef.current = true;

    // If there's a value in the search input, clear it immediately (state + DOM)
    try {
      if (searchValue) {
        setSearchValue('');
        if (inputRef?.current) {
          try {
            inputRef.current.value = '';
          } catch {}
          try {
            inputRef.current.blur();
          } catch {}
        }
      }
    } catch (e) {
      /* ignore */
    }

    const emp = resolveEmployee();
    if (!emp) {
      Swal.fire({ icon: 'warning', title: 'ยังไม่พบรหัสพนักงาน', text: 'กรุณาลองใหม่อีกครั้งในไม่กี่วินาที' });
      return;
    }

    // ensure any previous camera/reader is stopped and clear prior scan data
    try {
      stopScan();
    } catch (e) {
      /* ignore */
    }

    // clear refs and guards
    try {
      codeReaderRef.current = null;
    } catch (e) {}
    try {
      currentStreamRef.current = null;
    } catch (e) {}
    try {
      lastScannedRef.current = { value: '', time: 0 };
    } catch (e) {}

    ignoreSelectedItemRef.current = true;
    try {
      inputRef?.current?.blur();
    } catch {}

    // clear any UI/state produced by previous scans
    setSearchValue('');
    setPartNumber('');
    setLocation('');
    setModel('');
    setSource('');
    setTotal('');
    setMitId('');
    setIidId('');
    setIsEditMode(false);
    setPrevTotal('');
    setScanError('');
    setDraftData(null);
    setDraftError('');
    setDevices([]);
    setSelectedDeviceId('');

    setScanDrawerOpen(true);

    // start camera after drawer animation
    setTimeout(() => {
      try {
        startCamera(undefined, mySeq);
      } catch (e) {
        console.warn('startCamera on open failed', e);
      }

      // allow new decodes for THIS session only after short delay
      setTimeout(() => {
        // only clear the block if the session hasn't been invalidated meanwhile
        if (startSeqRef.current === mySeq) {
          scanHandledRef.current = false;
        }
      }, 600); // ปรับเวลาตามความเสถียรของอุปกรณ์ (500-800ms แนะนำ)
    }, 300);
  }, [startCamera, stopScan]);
  const resolveEmployee = useCallback(() => {
    // 1) state ถ้ามี
    if (employee) return employee;

    // 2) sessionStorage: employee
    const emp = sessionStorage.getItem('employee');
    if (emp) return emp;

    // 3) sessionStorage: user.data.user.employeeID
    try {
      const userStr = sessionStorage.getItem('user');
      if (userStr) {
        const parsed = JSON.parse(userStr);
        const id = parsed?.data?.user?.employeeID;
        if (id) return id;
      }
    } catch {}

    return ''; // ไม่เจอจริง ๆ
  }, [employee]);
  // ==============================
  // 7) EFFECTS
  // ==============================
  // load user from session
  useEffect(() => {
    const user = sessionStorage.getItem('user');
    if (user) setUserData(JSON.parse(user));
    // hydrate employee ทันทีจาก sessionStorage ถ้ามี
    const emp = sessionStorage.getItem('employee');
    if (emp) setEmployee(emp);
  }, []);

  // set employee after userData ready
  useEffect(() => {
    if (userData && userData.data?.user?.employeeID) {
      setEmployee(userData.data.user.employeeID);
      console.log('set employee from userData', userData.data.user.employeeID);
    } else {
      const storedEmployee = sessionStorage.getItem('employee');
      if (storedEmployee) {
        setEmployee(storedEmployee);
      }
    }
  }, [userData]);

  // hydrate from selectedItem
  useEffect(() => {
    if (ignoreSelectedItemRef.current) return;
    if (selectedItem) {
      setPartNumber(selectedItem.mit_item_code ?? selectedItem.code ?? '');
      setLocation(selectedItem.mit_location ?? selectedItem.location ?? '');
      setModel(selectedItem.mit_item_model ?? selectedItem.model ?? '');
      setSource(selectedItem.mit_source_code ?? selectedItem.source ?? '');
      setTotal(selectedItem.iid_qty != null ? String(selectedItem.iid_qty) : selectedItem.total != null ? String(selectedItem.total) : '');
      setMitId(selectedItem.mit_id ?? selectedItem.MitId ?? '');
      setIidId(selectedItem.iid_id ?? selectedItem.IidId ?? '');
      if (inputRef.current) {
        try {
          inputRef.current.focus();
          inputRef.current.select();
        } catch {}
      }
      setIsEditMode(false);
    }
  }, [selectedItem]);

  // focus input on mount
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, []);

  // fetch draft when drawer open
  const fetchDraft = useCallback(async () => {
    setDraftLoading(true);
    setDraftError('');
    setDraftData(null);
    try {
      const emp =
        employee ||
        sessionStorage.getItem('employee') ||
        (sessionStorage.getItem('user') &&
          (() => {
            try {
              return JSON.parse(sessionStorage.getItem('user')).data.user.employeeID;
            } catch {
              return '';
            }
          })());

      // Use a different endpoint for Auditors (no params)
      const url =
        String(groupName) === 'Auditor'
          ? `${API_BASE_URL}/showHistoryAuditor?employee=${encodeURIComponent(emp)}`
          : `${API_BASE_URL}/getInventoryCheckList?employee=${encodeURIComponent(emp)}`;

      const resp = await fetch(url, { method: 'GET' });
      if (!resp.ok) throw new Error(`Status ${resp.status}`);
      const data = await resp.json();
      setDraftData(Array.isArray(data) ? data : data ? [data] : []);
    } catch (err) {
      setDraftError(err?.message || 'Failed to load draft');
    } finally {
      setDraftLoading(false);
    }
  }, [employee, groupName]);

  const resetScanSession = useCallback((mode = 'hard') => {
    // ยกเลิก animation loop ของ BarcodeDetector
    try {
      if (detectorAnimationRef.current) {
        cancelAnimationFrame(detectorAnimationRef.current);
        detectorAnimationRef.current = null;
      }
    } catch {}

    // ปิดกล้อง/หยุดทุก track + ล้าง video element
    try {
      const stream = currentStreamRef.current || videoRef.current?.srcObject;
      if (stream?.getTracks) stream.getTracks().forEach((t) => t.stop());
    } catch {}
    if (videoRef.current) {
      try {
        videoRef.current.pause?.();
      } catch {}
      try {
        videoRef.current.srcObject = null;
      } catch {}
      try {
        videoRef.current.removeAttribute?.('src');
      } catch {}
      try {
        videoRef.current.load?.();
      } catch {}
    }
    currentStreamRef.current = null;

    // ปิด/เคลียร์ ZXing reader
    try {
      const reader = codeReaderRef.current;
      if (reader) {
        try {
          reader.reset?.();
        } catch {}
        try {
          reader.stopContinuousDecode?.();
        } catch {}
        try {
          reader.stop?.();
        } catch {}
        try {
          reader.close?.();
        } catch {}
      }
    } catch {}
    codeReaderRef.current = null;

    // ล้าง detector instance
    barcodeDetectorRef.current = null;

    // ล้าง guards/caches ทั้งหมด
    scanHandledRef.current = false;
    lastScannedRef.current = { value: '', time: 0 };
    closingRef.current = false;
    ignoreSelectedItemRef.current = false;

    // ล้าง state ที่เกี่ยวกับการสแกนให้เกลี้ยง
    setScanning(false);
    setScanError('');
    setDevices([]);
    setSelectedDeviceId('');

    if (mode === 'hard') {
      // เคลียร์ UI ที่อาจติดมาจาก session ก่อน (input + ข้อมูลจากการสแกน)
      setSearchValue('');
      setPartNumber('');
      setLocation('');
      setModel('');
      setSource('');
      setTotal('');
      setMitId('');
      setIidId('');
      setIsEditMode(false);
      setPrevTotal('');
      setHasError(false);
      // ไม่แตะ draft drawer/สถานะอื่น ๆ หากไม่ต้องการ
    }
  }, []);

  useEffect(() => {
    if (topDrawerOpen) fetchDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topDrawerOpen]);

  // cleanup scanner on unmount
  useEffect(() => {
    return () => {
      try {
        stopScan();
      } catch {}
    };
  }, [stopScan]);

  // Ensure camera is stopped whenever the scan drawer is closed
  useEffect(() => {
    if (!scanDrawerOpen) {
      // always try to stop and wait a tick to ensure tracks are stopped
      try {
        stopScan();
      } catch (e) {
        console.warn('stopScan on drawer close failed', e);
      }
    }
  }, [scanDrawerOpen, stopScan]);

  return (
    <Grid size={{ xs: 12, md: 6 }} sx={{ padding: '19px' }}>
      <Button
        onClick={() => {
          setTopDrawerOpen((s) => {
            const next = !s;
            if (next) setSelectedDraftStatus('all'); // activate "All" when opening
            return next;
          });
        }}
        disableRipple
        sx={{
          position: 'fixed',
          right: 0,
          top: '70%',
          borderRadius: 0,
          minWidth: 56,
          height: 56,
          p: 0,
          // show red only when the top drawer is open and the camera drawer is closed
          bgcolor: topDrawerOpen && !scanDrawerOpen ? 'error.main' : 'warning.main',
          color: 'white', // ensures icons using currentColor inherit white
          zIndex: 1400,
          boxShadow: '0 6px 18px rgba(0,0,0,0.18)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'background-color 180ms ease, transform 120ms ease',
          '&:hover': { bgcolor: topDrawerOpen && !scanDrawerOpen ? 'error.dark' : 'warning.dark', transform: 'translateX(-4px)' },
          '&:active': { transform: 'translateX(-2px) scale(0.99)' },
          '&:focus': { outline: '3px solid rgba(255,255,255,0.12)' }
        }}
        aria-label={topDrawerOpen ? 'close-draft-api' : 'open-draft-api'}
      >
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: topDrawerOpen ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.10)',
            color: 'white',
            borderRadius:30  
          }}
        >
          {topDrawerOpen ? <XCircle size={22} color="white" /> : <ChecklistRtlIcon sx={{ fontSize: 26, color: 'white' }} />}
        </Box>
      </Button>


      <Stack direction="row" spacing={2} alignItems="center">
        <Box sx={{ width: '100%', ml: { xs: 0, md: 2 } }}>
          <FormControl sx={{ width: { xs: '100%', md: 224 } }}>
            <OutlinedInput
              id="header-search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  await handleSearch();
                }
              }}
              startAdornment={
                <InputAdornment position="start" sx={{ mr: -0.5 }}>
                  <SearchNormal1 size={16} />
                </InputAdornment>
              }
              aria-describedby="header-search-text"
              slotProps={{ input: { 'aria-label': 'weight' } }}
              placeholder="Search Item Code"
              sx={{ '& .MuiOutlinedInput-input': { p: 1.5 } }}
              inputRef={inputRef}
            />
            {/* <p>เรียกใช้ฟังก์ชันแล้ว: {count} ครั้ง</p> */}
          </FormControl>
        </Box>

        <IconButton
                    sx={{
                      backgroundColor: 'secondary.main',
                      color: 'white',
                      '&:hover': { backgroundColor: 'secondary.dark' }
                    }}
                    onClick={handleScanClick}
                    aria-label="open-camera"
                  >
                    <ScanBarcode size={26} />
                  </IconButton>
      </Stack>

      {hasSearchResult && (
        <>
          <Grid item xs={12} md={6} sx={{ mt: 3 }}>
            <Box sx={{ textAlign: 'center', width: '100%' }}>
              <Typography
                variant="body2"
                component="div"
                sx={{ fontSize: '25px', fontWeight: 700, color: '#1d69ccff', lineHeight: 1.2 }}
              >
                Current Stock
              </Typography>
              <Typography
                variant="body2"
                component="div"
                sx={{ fontSize: '25px', mt: 1, fontWeight: 700, color: '#292929ff', lineHeight: 1.2 }}
              >
                {total}
              </Typography>
            </Box>
          </Grid>

          <Grid item xs={12} md={6} spacing={2} sx={{ mt: 4 }}>
            <Box sx={{ width: '100%', borderRadius: 1, overflow: 'hidden' }}>
              {[
                { key: 'part', label: 'Item Code', value: partNumber },
                { key: 'loc', label: 'Location', value: location },
                { key: 'model', label: 'Model', value: model },
                { key: 'source', label: 'Source', value: source }
              ].map((row, i, arr) => (
                <Box
                  key={row.key}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 1.25,
                    
                    borderBottom: i < arr.length - 1 ? '1px dashed rgba(0,0,0,0.12)' : 'none'
                  }}
                >
                  <Typography variant="subtitle2" color="textSecondary" sx={{ fontSize: '20px' }}>
                    {row.label}
                  </Typography>
                  <Typography variant="body1" sx={{ fontFamily: 'monospace', fontWeight: 700,fontSize: '20px' }}>
                     {row.value ?? '—'}
                  </Typography>
                </Box>
              ))}
            </Box>
          
          </Grid>
          {!hasError && (
            <Grid item xs={12}>
              <Box
                sx={{
                  position: 'fixed',
                  bottom: isKeyboardVisible ? '60px' : '0',
                  left: 0,
                  width: '100%',
                  backgroundColor: 'white',
                  padding: '20px 24px',
                  color: 'white',
                  textAlign: 'center',
                  borderRadius: '4px',
                  boxShadow: '0px -2px 5px rgba(0,0,0,0.1)',
                  zIndex: 1000
                }}
              >
                <Stack direction="column" spacing={1} alignItems="center" justifyContent="center">
                  <FormControl sx={{ width: { xs: '100%', md: 280 } }}>
                    <OutlinedInput
                      id="total-input"
                      value={total}
                      type="text"
                      // dynamic inputMode: numeric for pcs (integer), decimal for others
                      inputMode={
                        String(stockUnit || '')
                          .toLowerCase()
                          .includes('pcs')
                          ? 'numeric'
                          : 'decimal'
                      }
                      // remove strict pattern to avoid blocking intermediate input
                      // pattern={(String(stockUnit || '').toLowerCase().includes('pcs')) ? '^[0-9]+$' : '^[0-9]+(\\.[0-9]+)?$'}
                      onChange={(e) => {
                        // allow trailing dot while typing so user can type "1."
                        const cleaned = sanitizeTotal(e.target.value, stockUnit, { allowTrailingDot: true });
                        const n = parseFloat(cleaned);
                        if (!Number.isNaN(n) && n < 0) {
                          Swal.fire({ icon: 'warning', title: 'Invalid value', text: 'You cannot insert number less than 0' });
                          setTotal('');
                          return;
                        }
                        setTotal(cleaned);
                      }}
                      onBlur={(e) => {
                        // finalize/normalize value on blur
                        const cleaned = sanitizeTotal(e.target.value, stockUnit, { allowTrailingDot: false });
                        const n = parseFloat(cleaned);
                        if (!Number.isNaN(n) && n < 0) {
                          Swal.fire({ icon: 'warning', title: 'Invalid value', text: 'You cannot insert number less than 0' });
                          setTotal('');
                          return;
                        }
                        setTotal(cleaned);
                      }}
                      onPaste={(e) => {
                        try {
                          const pasted = (e.clipboardData || window.clipboardData).getData('text') || '';
                          const cleaned = sanitizeTotal(pasted, stockUnit, { allowTrailingDot: true });
                          const n = parseFloat(cleaned);
                          e.preventDefault(); // we'll handle paste ourselves
                          if (!Number.isNaN(n) && n < 0) {
                            Swal.fire({ icon: 'warning', title: 'Invalid value', text: 'You cannot insert number less than 0' });
                            setTotal('');
                            return;
                          }
                          setTotal(cleaned);
                        } catch (err) {
                          // fallback: do nothing special
                        }
                      }}
                      placeholder="Insert Value"
                      sx={{ '& .MuiOutlinedInput-input': { p: 1.5, textAlign: 'center' } }}
                      readOnly={!(String(groupName) !== 'Auditor' || isEditMode)}
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </FormControl>

                  {String(groupName) === 'Auditor' ? (
                    <Stack direction="row" spacing={1} sx={{ mt: 1, width: '100%' }}>
                      <Button
                        variant={isEditMode ? 'contained' : 'outlined'}
                        color={isEditMode ? 'secondary' : 'error'}
                        startIcon={<XCircle size={16} color={isEditMode ? '#fff' : '#ff0000ff'} />}
                        onClick={handleToggleEdit}
                        disabled={isSaving}
                        sx={{ textTransform: 'none', py: 1, flex: 1 }}
                      >
                        {isEditMode ? 'Cancel' : 'Incorrect'}
                      </Button>
                      <Button
                        variant="contained"
                        sx={{
                          background: 'linear-gradient(90deg, #1b1fe4ff 0%, #0a76cfff 100%)',
                          color: 'white',
                          '&:hover': { background: 'linear-gradient(90deg, #1b1fe4ff 0%, #0a76cfff 100%)' }
                        }}
                        startIcon={<CheckCircle size={16} color="#ffffffff" />}
                        onClick={isEditMode ? handleSaveCorrect : handleCorrect}
                        disabled={isSaving}
                        sx={{ textTransform: 'none', py: 1, flex: 1 }}
                      >
                        {isEditMode ? 'Save' : 'Correct'}
                      </Button>
                    </Stack>
                  ) : (
                    <Button
                      variant="contained"
                      startIcon={<CheckCircle size={16} color="#fff" />}
                      onClick={handleSave}
                      disabled={isSaving}
                      sx={{
                        background: 'linear-gradient(90deg, #1b1fe4ff 0%, #0a76cfff 100%)',
                          color: 'white',
                          '&:hover': { background: 'linear-gradient(90deg, #1b1fe4ff 0%, #0a76cfff 100%)' },
                        mt: 1,
                        textTransform: 'none',
                        px: 2,
                        py: 1,
                        width: '100%'
                      }}
                    >
                      Save
                    </Button>
                  )}
                </Stack>
              </Box>
            </Grid>
          )}
        </>
      )}

      {!hasSearchResult && (
          <Box
            onClick={handleScanClick}
            component="img"
            src="/inventory_management_app_uat/assets/images/searching.png"
            alt="auth background"
            sx={{
              // position: 'absolute',
              inset: 0,
              width: '100%',
              height: '50%',
              objectFit: 'cover',
              marginTop: 8,
              zIndex: -2
            }}
          />
      )}

      {/* Camera preview drawer */}

      <Drawer
        anchor="bottom"
        open={scanDrawerOpen}
        onClose={() => {
          setScanDrawerOpen(false);
          stopScan();
        }}
        ModalProps={{ keepMounted: true }}
        PaperProps={{ sx: { height: '80vh', borderRadius: '16px 16px 0 0', overflow: 'hidden' } }}
      >
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Box
            sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'primary.main', color: 'white' }}
          >
            <Typography variant="h6">Scan QR/Barcode</Typography>
            <Button
              onClick={() => {
                setScanDrawerOpen(false);
                stopScan();
              }}
              color="inherit"
            >
              Close
            </Button>
          </Box>
          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', bgcolor: 'black' }}>
            <Box
              sx={{ width: '100%', height: '100%', position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
            >
              <video ref={videoRef} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted playsInline />
            </Box>
              {/* dark translucent mask with transparent center (visual only) */}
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

              {/* keyframes for laser */}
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

      <Drawer
        anchor="top"
        open={topDrawerOpen}
        onClose={() => setTopDrawerOpen(false)}
        PaperProps={{
          sx: {
            borderRadius: 0,
            height: '150vh',
            overflow: 'auto',
            bgcolor: 'background.paper'
          }
        }}
      >
        <Box sx={{ p: 2 }}>
          <Box sx={{ mb: 1 }}>
            <Typography variant="h2" align="center" sx={{ fontWeight: 700 ,color: '#1d69ccff'}}>
               List Tag
            </Typography>
          </Box>

          {/* status chip on top */}
           <Box sx={{ mb: 2, textAlign: 'center',mt: 2 }}>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: 1.5,
                py: 0.5
              }}
            >
              <Typography variant="h3" sx={{ fontWeight: 700 }}>
                {String(groupName) === 'Auditor' ? 'Scanned Tags:' : 'Remain Tag:'}
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 700 }}>
                {normalCount}/{totalCount}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ mt: 1 }}>
            {draftLoading ? (
              <Typography>Loading...</Typography>
            ) : draftError ? (
              <Typography color="error">{draftError}</Typography>
            ) : Array.isArray(draftData) && draftData.length ? (
              <>
                {/* ปุ่มสถานะ */}
                {String(groupName) === 'Auditor' ? null : (
                  <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap' }}>
                    {STATUS_OPTIONS.map((opt) => (
                      <Button
                        key={opt.key}
                        size="small"
                        onClick={() => setSelectedDraftStatus(opt.value)}
                        variant={selectedDraftStatus === opt.value ? 'contained' : 'outlined'}
                        sx={{
                          textTransform: 'none',
                          px: 1.5,
                          py: 0.5,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        {/* small colored circle */}
                        <Box
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            bgcolor: opt.value === 'all' ? getStatusColor('1') : getStatusColor(opt.value),
                            border: '1px solid rgba(0,0,0,0.06)'
                          }}
                        />
                        {/* label with count */}
                        <Typography variant="button">
                          {opt.label} ({opt.value === 'all' ? statusCounts.all : (statusCounts[String(opt.value)] ?? 0)})
                        </Typography>
                      </Button>
                    ))}
                  </Stack>
                )}

                {String(groupName) === 'Auditor' ? (
                  // Auditors: show all items directly
                  <Box sx={{ mt: 1, maxWidth: 900, mx: 'auto', display: 'grid', gap: 2 }}>
                    {(() => {
                      const items = Array.isArray(draftData) ? draftData : [];
                      if (!items.length) return <Typography color="textSecondary">No items found.</Typography>;
                      return items.map((item) => {
                        const itemFlag = String(item?.iid_status_flag ?? item?.IidStatusFlag ?? item?.iid_status ?? '1');
                        const itemStatus = statusMap[itemFlag] || statusMap['1'];
                        return (
                          <Box
                            key={item.iid_id ?? item.mit_id ?? `${itemFlag}-${item.mit_item_code}`}
                            sx={{
                              border: '1px solid',
                              borderColor: itemStatus.border,
                              borderRadius: 2,
                              p: 2,
                              bgcolor: itemStatus.bg,
                              boxShadow: 1
                            }}
                          >
                             <Box sx={{ display: 'flex', justifyContent: 'flex-start', mb: 1 }}>
                              <Typography variant="h5" color="textSecondary" sx={{ mr: 1 }}>
                                Tag No
                              </Typography>
                              <Typography variant="h5" sx={{ fontFamily: 'monospace' }}>
                                #{item.mit_tag_no ?? item.mit_tag_no ?? '—'}
                              </Typography>
                           </Box>
                            {/* ...existing card UI... */}
                            <Box
                              sx={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1px 1fr',
                                gap: 2,
                                alignItems: 'start'
                              }}
                            >
                              <Box>
                                <Typography variant="h5" color="textSecondary">
                                  Part number
                                </Typography>
                                <Typography variant="body1" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                  {item.mit_item_code ?? '—'}
                                </Typography>

                                <Box sx={{ mt: 2 }}>
                                  <Typography variant="h5" color="textSecondary">
                                    Location
                                  </Typography>
                                  <Typography variant="body1" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                    {item.mit_location ?? item.location ?? '—'}
                                  </Typography>
                                </Box>
                                <Box sx={{ mt: 2 }}>
                                  <Typography variant="h5" color="textSecondary">
                                    Manager Count
                                  </Typography>
                                  <Typography variant="h4" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                    {item.lid_before_qty ?? '—'}
                                  </Typography>
                                </Box>
                              </Box>

                              <Box sx={{ bgcolor: 'divider', width: '100%', height: '100%', opacity: 0.6 }} />

                              <Box>
                                <Typography variant="h5" color="textSecondary">
                                  Model
                                </Typography>
                                <Typography variant="body1" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                  {item.mit_item_model ?? item.model ?? '—'}
                                </Typography>

                                <Box sx={{ mt: 2 }}>
                                  <Typography variant="h5" color="textSecondary">
                                    Source
                                  </Typography>
                                  <Typography variant="body1" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                    {item.mit_source_code ?? item.source ?? '—'}
                                  </Typography>
                                </Box>
                                <Box sx={{ mt: 2 }}>
                                  <Typography variant="h5" color="textSecondary">
                                    Auditor Count
                                  </Typography>
                                  <Typography variant="h4" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                    {item.lid_after_qty ?? '—'}
                                  </Typography>
                                </Box>
                              </Box>
                            </Box>
                          </Box>
                        );
                      });
                    })()}
                  </Box>
                ) :                selectedDraftStatus === null ? (
                  <Typography color="textSecondary" sx={{ mt: 1 }}>
                    กรุณาเลือกสถานะด้านบนเพื่อดูรายการ
                  </Typography>
                ) : (
                  <Box sx={{ mt: 1, maxWidth: 900, mx: 'auto', display: 'grid', gap: 2 }}>
                    {(() => {
                      // filter draftData according to selectedDraftStatus ('all' => no filter)
                      const list = Array.isArray(draftData) ? draftData : [];
                      const filtered = list.filter((item) => {
                        if (!selectedDraftStatus || selectedDraftStatus === 'all') return true;
                        const flag = String(item?.iid_status_flag ?? item?.IidStatusFlag ?? item?.iid_status ?? '1');
                        return flag === String(selectedDraftStatus);
                      });

                      if (!filtered.length) {
                        return <Typography color="textSecondary">No data for selected status.</Typography>;
                      }

                      return filtered.map((row, idx) => {
                        const rowKey = row?.iid_id ?? row?.mit_id ?? row?.mit_item_code ?? `row-${idx}`;
                        const itemFlag = String(row?.iid_status_flag ?? row?.IidStatusFlag ?? row?.iid_status ?? '1');
                        const itemStatus = statusMap[itemFlag] || statusMap['1'];
                        return (
                          <Box
                            key={rowKey}
                            sx={{
                              border: '1px solid',
                              borderColor: itemStatus.border,
                              borderRadius: 2,
                              p: 2,
                              bgcolor: itemStatus.bg,
                              boxShadow: 1
                            }}
                          >
                            <Box sx={{ display: 'flex', justifyContent: 'flex-start', mb: 1 }}>
                              <Typography variant="h5" color="textSecondary" sx={{ mr: 1 }}>
                                Tag No 
                              </Typography>
                              <Typography variant="h5" sx={{ fontFamily: 'monospace' }}>
                                #{row.mit_tag_no ?? row.mit_tag_no ?? '—'}
                              </Typography>
                           </Box>
                            <Box
                              sx={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 1px 1fr',
                                gap: 2,
                                alignItems: 'start'
                              }}
                            >
                              <Box>
                                <Typography variant="subtitle2" color="textSecondary">
                                  Item Code
                                </Typography>
                                <Typography variant="body1" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                  {row.mit_item_code ?? '—'}
                                </Typography>

                                <Box sx={{ mt: 2 }}>
                                  <Typography variant="subtitle2" color="textSecondary">
                                    Location
                                  </Typography>
                                  <Typography variant="body1" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                    {row.mit_location ?? row.location ?? '—'}
                                  </Typography>
                                </Box>
                                {itemFlag === '2' && (
                                  <Box sx={{ mt: 2 }}>
                                    <Typography variant="subtitle2" color="textSecondary">
                                      Manage Count
                                    </Typography>
                                    <Typography variant="body1" sx={{ mt: 0.5, color: '#203accff', fontWeight: 700 }}>
                                      {row.iid_qty}
                                    </Typography>
                                  </Box>
                                )}
                              </Box>

                              <Box sx={{ bgcolor: 'divider', width: '100%', height: '100%', opacity: 0.6 }} />

                              <Box>
                                <Typography variant="subtitle2" color="textSecondary">
                                  Model
                                </Typography>
                                <Typography variant="body1" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                  {row.mit_item_model ?? row.model ?? '—'}
                                </Typography>

                                <Box sx={{ mt: 2 }}>
                                  <Typography variant="subtitle2" color="textSecondary">
                                    Source
                                  </Typography>
                                  <Typography variant="body1" sx={{ mt: 0.5,color: '#203accff', fontWeight: 700 }}>
                                    {row.mit_source_code ?? row.source ?? '—'}
                                  </Typography>
                                </Box>
                              </Box>
                            </Box>
                          </Box>
                        );
                      });
                     })()}
                   </Box>
                  )}
              </>
            ) : (
              <Typography color="textSecondary" sx={{ mt: 1 }}>
                No data found.
              </Typography>
            )}
          </Box>
        </Box>
      </Drawer>
    </Grid>
  );
}
