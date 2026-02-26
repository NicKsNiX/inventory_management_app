import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Alert,
  Collapse,
  IconButton,
  Drawer,
  Stack,
  FormControl,
  OutlinedInput,
  Button,
  InputLabel
} from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import KeyboardDoubleArrowRightIcon from '@mui/icons-material/KeyboardDoubleArrowRight';
import HistoryIcon from '@mui/icons-material/History';
import Swal from 'sweetalert2';
import { API_BASE_URL } from '../../config';
import TouchAppRoundedIcon from '@mui/icons-material/TouchAppRounded';
export default function InventoryReconfirm() {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelEditable, setPanelEditable] = useState(false);
  const [panelQty, setPanelQty] = useState(''); // Qty Adjust
  const [panelQtyB, setPanelQtyB] = useState(''); // Qty Before (แสดงฝั่งซ้าย)
  const [warehouseList, setWarehouseList] = useState([]); // [{wh, qty}]
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyItems, setHistoryItems] = useState([]);
  // ---------- Helpers: รองรับชื่อฟิลด์หลายแบบ ----------
  const getCode = (row) => row?.code ?? row?.mit_item_code ?? row?.item_cd ?? row?.ItemCD ?? 'No Data';
  const getWarehouse = (row) => row?.mit_warehouse_code ?? row?.warehouse ?? row?.Warehouse ?? 'No Data';
  const getLocation = (row) => row?.mit_location ?? row?.location ?? row?.Location ?? 'No Data';
  const getQtyAdjust = (row) => row?.QtyAdjust ?? row?.qty_adjust ?? 0;
  const getQtyBefore = (row) => row?.QtyBefore ?? row?.qty_before ?? row?.iid_qty ?? row?.qty ?? row?.total ?? 0;
  const getIid = (row) => row?.iid_id ?? row?.IidID ?? null;

  // ---------- ดึงข้อมูล ----------
  useEffect(() => {
    fetchItems();
  }, []);
  const fetchItems = async () => {
    setError('');
    setLoading(true);
    try {
      let employee = '';
      const raw = sessionStorage.getItem('user');
      if (raw) {
        try {
          const u = JSON.parse(raw);
          employee = u?.data?.user?.employeeID ?? '';
        } catch {}
      }
      const url = `${API_BASE_URL}/inventoryInformationReconfirm${employee ? `?employee=${encodeURIComponent(employee)}` : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Request failed ${res.status}`);
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e?.message || 'Error fetching items');
    } finally {
      setLoading(false);
    }
  };

  // ---------- ให้การ์ดแสดง “1 แถวต่อ 1 item code” ----------
  const uniqueItems = useMemo(() => {
    return Array.from(new Map(items.map((r) => [getCode(r), r])).values());
  }, [items]);
  
  const openHistoryDrawer = async () => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryError('');
    try {
      // เอา employee จาก session
      let employee = '';
      const raw = sessionStorage.getItem('user');
      if (raw) {
        try {
          const u = JSON.parse(raw);
          employee = u?.data?.user?.employeeID ?? '';
        } catch {}
      }

      const url = `${API_BASE_URL}/inventoryInformationHisReconfirm${employee ? `?employee=${encodeURIComponent(employee)}` : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Request failed ${res.status}`);

      let data = null;
      try { data = await res.json(); } catch { data = []; }
      console.log(" Data history ===>"+JSON.stringify(data));
      setHistoryItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setHistoryError(err?.message || 'โหลดประวัติล้มเหลว');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (window.visualViewport) {
      const onResize = () => {
        const viewport = window.visualViewport;
        const heightDiff = window.innerHeight - viewport.height;
        setKeyboardHeight(heightDiff > 0 ? heightDiff : 0);
      };
      window.visualViewport.addEventListener('resize', onResize);
      return () => window.visualViewport.removeEventListener('resize', onResize);
    }
  }, []);

  const getEmployeeFromSession = () => {
    try {
      const raw = sessionStorage.getItem('user');
      if (!raw) return '';
      const u = JSON.parse(raw);
      return u?.data?.user?.employeeID ?? '';
    } catch {
      return '';
    }
  };

  const handleCardClick = async (it) => {
    try {
      setDetailLoading(true);
      const code = getCode(it);
      setExpanded((prev) => (prev === code ? null : code));
      const grouped = new Map(); // wh -> {wh, qty}
      items
        .filter((row) => getCode(row) === code)
        .forEach((row) => {
          const wh = String(getWarehouse(row) ?? '');
          const qty = Number(getQtyAdjust(row) ?? 0);
          const cur = grouped.get(wh) || { wh, qty: 0 };
          cur.qty += qty;
          grouped.set(wh, cur);
        });
      setWarehouseList(Array.from(grouped.values()));
      setSelectedWarehouse('');
      setSelectedDetail(null);
      setPanelEditable(false);
      setPanelOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleChooseWarehouse = (code, wh) => {
    setSelectedWarehouse(wh);
    const row = items.find((r) => getCode(r) === code && String(getWarehouse(r) ?? '') === String(wh ?? ''));
    if (row) {
      setSelectedDetail(row);
      setPanelQty(String(getQtyAdjust(row) ?? ''));
      setPanelQtyB(String(getQtyBefore(row) ?? ''));
      setPanelEditable(false);
      setPanelOpen(true);
    } else {
      setSelectedDetail(null);
      setPanelOpen(false);
    }
  };

  // ---------- Payload ช่วย ----------
  const buildPayload = () => {
    const employee = getEmployeeFromSession();
    return {
      qty: Number(panelQty),
      employee,
      itemCode: getCode(selectedDetail),
      warehouse: getWarehouse(selectedDetail),
      iid_id: getIid(selectedDetail)
    };
  };

  return (
    <Box sx={{ p: { xs: 2, md: 1 }, maxWidth: 980 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h3" sx={{ fontWeight: 700 }}>
            Inventory Adjust
          </Typography>

          <Button
            onClick={openHistoryDrawer}
            startIcon={<HistoryIcon />}
            sx={{
              bgcolor: '#FFF3E0',          // พื้นหลังส้มอ่อน
              color: '#E65100',            // ตัวอักษรและ icon ส้มเข้ม
              textTransform: 'none',
              fontWeight: 600,
              borderRadius: 2,
              px: 2,
              '&:hover': {
                bgcolor: '#FFE0B2'         // พื้นหลัง hover ส้มเข้มขึ้นเล็กน้อย
              },
              '&:active': {
                bgcolor: '#E65100',     // กดแล้วพื้นหลังส้มเข้ม
                color: '#FFFFFF',       // กดแล้ว font+icon ขาว
              }
            }}
          >
            History
          </Button>
        </Box>
      {!!error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {!loading && items.length === 0 && !error && (
        <Alert severity="info" sx={{ mb: 2 }}>
          No data available.  
        </Alert>
      )}

      {uniqueItems.length > 0 && (
        <Paper elevation={0} sx={{ p: 1, mb: 1, bgcolor: 'transparent' }}>
          {/* <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 1 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, textAlign: 'left', width: '45%' }}>
              Item Code
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, textAlign: 'left', width: '50%' }}>
              Location
            </Typography>
          </Box> */}
        </Paper>
      )}

      {uniqueItems.map((it) => {
        const code = getCode(it);
        const isOpen = expanded === code;
        // ถ้ารหัสเดียวมีหลาย location ให้โชว์ Multiple
        const locs = Array.from(
          new Set(
            items
              .filter((r) => getCode(r) === code)
              .map((r) => getLocation(r))
              .filter(Boolean)
          )
        );
        const locationToShow = locs.length <= 1 ? (locs[0] ?? '—') : 'Multiple';

        return (
          <Box key={code}>
            <Paper
              elevation={2}
              sx={{
                p: 1.25,
                mb: 1.25,
                borderRadius: 3,
                boxShadow: '0 6px 16px rgba(0,0,0,0.08)',
                cursor: 'pointer',
                ':hover': { boxShadow: '0 10px 22px rgba(0,0,0,0.12)' }
              }}
              onClick={() => handleCardClick(it)}
            >
              {/* แถวหัวคอลัมน์ */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  alignItems: 'center',
                  px: 0.5,
                  pb: 0.5
                }}
              >
                <Typography variant="h4" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                  Part No
                </Typography>
                <Typography
                  variant="h4"
                  sx={{ fontWeight: 700, color: 'text.secondary', textAlign: 'right' }}
                >
                  Location
                </Typography>
              </Box>
               <Box
                  sx={{
                    background: 'linear-gradient(90deg,#1b1fe4 0%,#0a76cf 100%)',
                    color: '#fff',
                    borderRadius: '999px',
                    px: 1.5,
                    py: 1,
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    alignItems: 'center',
                    mb: 1,
                    overflow: 'hidden'
                  }}
                >
                  <Typography sx={{ fontWeight: 900, letterSpacing: 0.3 }}>
                    {code}
                  </Typography>
                  <Typography sx={{ fontWeight: 900, letterSpacing: 0.3, textAlign: 'right' }}>
                    {locationToShow}
                  </Typography>
                </Box>
            </Paper>  

            <Collapse in={isOpen}>
              <Box sx={{ px: 1, pb: 1, bgcolor: '#f5f5f5', borderRadius: 1 }}>
                {warehouseList?.length ? (
                  <Stack spacing={1} sx={{ px: 1, pb: 1 }}>
                   {warehouseList.map(({ wh, qty }) => (
                      <Button
                        key={`${code}-${wh}`}
                        fullWidth
                        variant="outlined"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleChooseWarehouse(code, wh);
                        }}
                        sx={{
                          borderStyle: 'dashed',
                          borderColor: 'divider',
                          textTransform: 'none',
                          justifyContent: 'space-between',
                          borderRadius: 2,
                          py: 1.1,
                          px: 1.25,
                          pr: 5.5,               // เผื่อที่ให้ไอคอนด้านขวา
                          position: 'relative',
                          bgcolor: '#fff',
                          ':hover': { boxShadow: 2, borderColor: 'primary.light', bgcolor: 'rgba(25,118,210,0.03)' },
                        }}
                      >
                        {/* ซ้าย: Warehouse (หัวข้อ + ค่า) */}
                        <Box>
                          <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', lineHeight: 1 }}>
                            Warehouse
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 800, mt: 0.25 }}>
                            {wh || '—'}
                          </Typography>
                        </Box>

                        {/* ขวา: Qty. (หัวข้อ + ค่า) */}
                        <Box sx={{ textAlign: 'right' }}>
                          <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', lineHeight: 1 }}>
                            Qty.
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 900, color: 'primary.main', mt: 0.25 }}>
                            {qty ?? 0}
                          </Typography>
                        </Box>

                        {/* ไอคอนแตะด้านขวา (วอเตอร์มาร์ก) */}
                        <TouchAppRoundedIcon
                          sx={{
                            position: 'absolute',
                            right: 10,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            opacity: 0.25,
                            fontSize: 28,
                            pointerEvents: 'none',
                          }}
                        />
                      </Button>
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="body2" sx={{ px: 1, pb: 1 }}>
                    ไม่พบ Warehouse สำหรับรายการนี้
                  </Typography>
                )}
              </Box>
            </Collapse>
          </Box>
        );
      })}

      {detailLoading && (
        <Alert severity="info" sx={{ mt: 2 }}>
          Loading detail...
        </Alert>
      )}

      {/* Drawer แก้ไข */}
      <Drawer
        anchor="bottom"
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        PaperProps={{
          sx: {
            p: 2,
            pt: 1.5,
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            maxWidth: 980,
            mx: 'auto',
            pb: `${keyboardHeight + 16}px`
          }
        }}
        ModalProps={{
          BackdropProps: { style: { backgroundColor: 'transparent', opacity: 0 } }
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>
            {selectedDetail ? getCode(selectedDetail) : 'Adjust Qty'}
          </Typography>
          {selectedWarehouse && (
            <Typography variant="body2" sx={{ color: 'text.secondary', ml: 1 }}>
              | WH: {selectedWarehouse}
            </Typography>
          )}
          <Button size="small" onClick={() => setPanelOpen(false)} sx={{ textTransform: 'none' }}>
            Close
          </Button>
        </Box>

        {selectedDetail && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Location: {getLocation(selectedDetail) || '—'}
          </Typography>
        )}

        {/* สองช่อง: ซ้าย Before (readonly), ขวา Adjust (editable) พร้อม Label */}
        {panelEditable ? (
          // ----- โหมดแก้ไข: 1 ช่องเต็มความกว้าง -----
          <Box sx={{ mt: 2 }}>
            <FormControl fullWidth variant="outlined">
              <InputLabel shrink htmlFor="qty-adjust">
                Edit
              </InputLabel>
              <OutlinedInput
                id="qty-adjust"
                type="number"
                value={panelQty}
                onChange={(e) => setPanelQty(e.target.value)}
                placeholder="Qty"
                inputProps={{ min: 0, inputMode: 'numeric', pattern: '[0-9]*' }}
                sx={{ '& .MuiOutlinedInput-input': { p: 1.5, fontSize: 16, textAlign: 'center' } }}
              />
            </FormControl>
          </Box>
        ) : (
          // ----- โหมดดู: 2 ช่อง + ลูกศร -----
          <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
            <FormControl fullWidth variant="outlined">
              <InputLabel shrink htmlFor="qty-before">
                Manager
              </InputLabel>
              <OutlinedInput
                id="qty-before"
                type="number"
                value={panelQtyB}
                onChange={(e) => setPanelQtyB(e.target.value)}
                placeholder="Qty"
                inputProps={{ readOnly: true }}
                sx={{ '& .MuiOutlinedInput-input': { p: 1.5, fontSize: 16, textAlign: 'center' } }}
              />
            </FormControl>

            <IconButton size="large" sx={{ alignSelf: 'center' }}>
              <KeyboardDoubleArrowRightIcon fontSize="large" />
            </IconButton>

            <FormControl fullWidth variant="outlined">
              <InputLabel shrink htmlFor="qty-adjust">
                Auditor
              </InputLabel>
              <OutlinedInput
                id="qty-adjust"
                type="number"
                value={panelQty}
                onChange={(e) => setPanelQty(e.target.value)}
                placeholder="Qty"
                inputProps={{ readOnly: true }} // โหมดดู ยังไม่ให้แก้จนกด Edit
                sx={{ '& .MuiOutlinedInput-input': { p: 1.5, fontSize: 16, textAlign: 'center' } }}
              />
            </FormControl>
          </Stack>
        )}

        {/* ปุ่มล่าง */}
        <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
          {!panelEditable ? (
            <>
              <Button
                variant="contained"
                color="primary"
                fullWidth
                onClick={async () => {
                  setPanelEditable(false);
                  const employee = getEmployeeFromSession();
                  if (!employee) {
                    alert('ไม่พบรหัสพนักงานใน session');
                    setPanelEditable(true);
                    return;
                  }
                  const payload = buildPayload();
                  const confirm = await Swal.fire({
                    title: 'Are you sure?',
                    text: 'Are you sure you want to accept this adjustment?',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Accept',
                    cancelButtonText: 'Cancel',
                    reverseButtons: true
                  });
                  if (confirm.isConfirmed) {
                    try {
                      const res = await fetch(`${API_BASE_URL}/updateReconfirmQtyInventory`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                      });
                      if (!res.ok) throw new Error(`Server error: ${res.status}`);
                      await res.json();
                              await Swal.fire({
                                  icon: 'success',
                                  title: 'Saved',
                                  text: 'Data saved successfully!',
                                  timer: 2000,            // 2 วินาที
                                  timerProgressBar: true, // แถบเวลา
                                  showConfirmButton: false,
                                  allowOutsideClick: false,
                                  allowEscapeKey: false,
                                });
                      setPanelOpen(false);
                      fetchItems();
                    } catch (err) {
                      Swal.fire('Error', `Somthin went wrong: ${err.message}`, 'error');
                      setPanelEditable(true);
                      setPanelOpen(true);
                    }
                  } else {
                    setPanelEditable(true);
                    setPanelOpen(true);
                  }
                }}
                sx={{ textTransform: 'none', py: 1.2 }}
              >
                Accept
              </Button>

              <Button
                variant="outlined"
                color="warning"
                fullWidth
                onClick={() => setPanelEditable(true)}
                sx={{ textTransform: 'none', py: 1.2 }}
              >
                Edit
              </Button>
            </>
          ) : (
            <>
              {/* ปุ่ม Confirm */}
              <Button
                variant="contained"
                color="success"
                fullWidth
                onClick={async () => {
                  const employee = getEmployeeFromSession();
                  if (!employee) {
                    alert('ไม่พบรหัสพนักงานใน session');
                    return;
                  }

                  const payload = {
                    qty: Number(panelQty),
                    employee,
                    itemCode: selectedDetail?.ItemCD ?? selectedDetail?.code ?? '',
                    warehouse: selectedDetail?.Warehouse ?? selectedDetail?.warehouse ?? '',
                    iid_id: selectedDetail?.IidID ?? null
                  };

                  try {
                  
                    const res = await fetch(`${API_BASE_URL}/confirmEditQtyAdjust`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(payload)
                    });
                    if (!res.ok) throw new Error(`Server error: ${res.status}`);
                    await res.json();
                    await Swal.fire({
                              icon: 'success',
                              title: 'Adjustment',
                              text: 'Adjustment confirmed successfully!',
                              timer: 2000, // 2 วินาที
                              timerProgressBar: true, // แถบเวลา
                              showConfirmButton: false,
                              allowOutsideClick: false,
                              allowEscapeKey: false
                            });
                    setPanelEditable(false);
                    setPanelOpen(false);
                    fetchItems(); // refresh list
                  } catch (err) {
                    console.error(err);
                    Swal.fire('Error', `Failed to confirm adjustment: ${err.message}`, 'error');
                  }
                }}
                sx={{ textTransform: 'none', py: 1.2 }}
              >
                Confirm
              </Button>

              {/* ปุ่ม Cancel */}
              <Button
                variant="outlined"
                color="error"
                fullWidth
                onClick={() => setPanelEditable(false)}
                sx={{ textTransform: 'none', py: 1.2 }}
              >
                Cancel
              </Button>
            </>
          )}
        </Stack>
      </Drawer>
      <Drawer
          anchor="right"
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          PaperProps={{
            sx: {
              width: { xs: '100%', sm: 420 },
              p: 2,
              pt: 1.5,
              borderTopLeftRadius: 2,
              borderBottomLeftRadius: 2,
            }
          }}
        >
          {/* Header */}
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>
              History
            </Typography>
            <Button size="small" onClick={() => setHistoryOpen(false)} sx={{ textTransform: 'none' }}>
              Close
            </Button>
          </Box>

          {/* Status */}
          {historyError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {historyError}
            </Alert>
          )}
          {historyLoading && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Loading...
            </Alert>
          )}

          {/* List */}
          {!historyLoading && !historyError && historyItems.length === 0 && (
            <Alert severity="info">History Not Found</Alert>
          )}

          {!historyLoading && !historyError && historyItems.length > 0 && (
            <Stack spacing={1.25} sx={{ mt: 1 }}>
              {historyItems.map((r, idx) => {
                const code = r.code ?? r.mit_item_code ?? r.item_cd ?? r.ItemCD ?? '—';
                const wh   = r.mit_warehouse_code ?? r.warehouse ?? r.Warehouse ?? '—';
                const loc  = r.mit_location ?? r.location ?? r.Location ?? '—';

                // ใช้ค่าตรงจาก query ใหม่ ไม่คำนวณ
                const before   = Number(r.QtyBefore   ?? r.qty_before   ?? 0);           // l.lid_before_qty
                const auditor  = Number(r.QtyAuditor  ?? r.qty_auditor  ?? r.iia_conf_qty   ?? 0); // a.iia_conf_qty
                const mConfirm = Number(r.QtyConfirm  ?? r.qty_confirm  ?? r.iia_reconf_qty ?? 0); // a.iia_reconf_qty
                const reconf   = Number(r.ReConfirmFlg ?? r.iia_reconf_flag ?? r.reconfirm_flag ?? 0); // 1 = มี confirm, 0 = ไม่มี

                const user = r.updated_by ?? r.iid_updated_by ?? r.employee ?? '—';
                const ts   = r.updated_at ?? r.timestamp ?? r.created_at ?? r.IidUpdatedAt ?? '';

                return (
                  <Paper
                    key={idx}
                    elevation={0}
                    sx={{
                      p: 1.5,
                      border: '1px dashed',
                      borderColor: 'divider',
                      borderRadius: 2,
                      bgcolor: 'background.default'
                    }}
                  >
                    {/* Header */}
                    <Typography variant="body1" sx={{ color: 'text.secondary' }}>
                      Item Code
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.75 }}>
                      <Typography variant="h4" sx={{ fontWeight: 800, color: '#203acc', flex: 1, lineHeight: 1.1 }}>
                        {code}
                      </Typography>
                      {!!ts && (
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                          {ts}
                        </Typography>
                      )}
                    </Box>

                    {/* W/H | Location */}
                    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 0.75 }}>
                      <Typography variant="body1" sx={{ color: 'text.secondary' }}>
                        Warehouse :
                      </Typography>
                      <Box sx={{ px: 1, py: 0.25, borderRadius: 1, fontFamily: 'monospace', fontWeight: 800, bgcolor: 'action.hover', color: '#203acc', fontSize: '0.95rem' }}>
                        {wh}
                      </Box>

                      <Typography variant="body1" sx={{ color: 'text.secondary', mx: 0.5 }}>
                        |
                      </Typography>

                      <Typography variant="body1" sx={{ color: 'text.secondary' }}>
                        Location:
                      </Typography>
                      <Box sx={{ px: 1, py: 0.25, borderRadius: 1, fontFamily: 'monospace', fontWeight: 800, bgcolor: 'action.hover', color: '#203acc', fontSize: '0.95rem' }}>
                        {loc}
                      </Box>
                    </Box>

                    {/* Before → Auditor */}
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'auto auto auto auto auto', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body1" sx={{ color: 'text.secondary' }}>
                        Manager
                      </Typography>
                      <Box sx={{ px: 1, py: 0.25, borderRadius: 1, fontWeight: 900, fontSize: '1.15rem', lineHeight: 1.2 }}>
                        {Number.isFinite(before) ? before : '—'}
                      </Box>

                      <Typography variant="h4" aria-hidden sx={{ mx: 0.5 }}>
                        →
                      </Typography>
                      {reconf === 1 && (
                      <Typography variant="body1" sx={{ color: 'text.secondary' }}>
                        Auditor
                      </Typography>
                      )}
                      {reconf === 0 && (
                      <Typography variant="body1" sx={{ color: 'text.secondary' }}>
                        Auditor Confirm
                      </Typography>
                      )}
                      <Box sx={{ px: 1, py: 0.25, borderRadius: 1, fontWeight: 900, fontSize: '1.25rem', color: 'success.main', lineHeight: 1.2 }}>
                        {Number.isFinite(auditor) ? auditor : '—'}
                      </Box>
                    </Box>

                    {/* แสดง Manager Confirm เฉพาะเมื่อ reconf === 1 */}
                    {reconf === 1 && (
                      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                        <Typography variant="body1" sx={{ color: 'text.secondary' }}>
                          Manager Confirm :
                        </Typography>
                        <Box sx={{ px: 1, py: 0.25, borderRadius: 1, fontWeight: 900, fontSize: '1.15rem', bgcolor: 'rgba(25,118,210,0.06)', color: 'primary.main', lineHeight: 1.2 }}>
                          {Number.isFinite(mConfirm) ? mConfirm : '—'}
                        </Box>
                      </Box>
                    )}

                    {/* ถ้าต้องการโชว์ผู้แก้ไข
                    <Typography variant="body2" sx={{ display: 'block', mt: 0.75 }}>
                      By <Box component="span" sx={{ fontWeight: 700 }}>{user}</Box>
                    </Typography> */}
                  </Paper>
                );
              })}

            </Stack>
          )}
      </Drawer>
    </Box>
  );
}
