import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Grid, Card, CardContent, Typography,Box ,Divider} from '@mui/material';
import { SearchNormal1, ScanBarcode,Check } from 'iconsax-reactjs'; 
import { API_BASE_URL } from '../../config';
import { set } from 'immutable';

export default function DashboardDefault() {
  const navigate = useNavigate();
  const [menuData, setMenuData] = useState([]);
  const [badgeCount, setBadgeCount] = useState(0);
  const [employee, setEmployee] = useState('');
    const displayName =
    (() => {
      try {
        const u = JSON.parse(sessionStorage.getItem('user') || 'null');
        const userObj = u?.data?.user;
        if (!userObj) return '';
        return userObj.name ?? `${userObj.name ?? ''}`.trim();
      } catch (e) {
        return '';
      }
    })() || '';
useEffect(() => {
  let employee = '';
  let spgId = '';

  try {
    const raw = sessionStorage.getItem('user');
    if (raw) {
      const session = JSON.parse(raw);
      employee = session?.data?.user?.employeeID || '';
      setEmployee(employee);
      spgId = String(session?.sa_permission_app ?? '');
    }
  } catch (e) {
    console.warn('parse session error:', e);
  }

  const base = API_BASE_URL;

  // ดึงเมนู
 const params = new URLSearchParams();
 if (employee) params.append('employee', employee);
 if (spgId) params.append('spg_id', spgId);

 const url = `${base.replace(/\/$/, '')}/getMenuinventory${params.toString() ? `?${params}` : ''}`;

 fetch(url)
   .then(res => res.json())
   .then(data => setMenuData(Array.isArray(data) ? data : []))
   .catch(() => setMenuData([]));
}, []);

useEffect(() => {
  if (!employee) return; // รอจนมีค่า employee

  const fetchBadge = () => {
    fetch(`${API_BASE_URL}/getInventoryReconfirmCount?employee=${employee}`)
      .then(res => res.json())
      .then(data => {
        // console.log('Badge count:', data);
        setBadgeCount(data);
      })
      .catch(err => console.error('Failed to fetch badge count:', err));
  };

  // เรียกครั้งแรกทันที
  fetchBadge();

  // ตั้ง interval ทุก 2 นาที (120000 ms)
  const interval = setInterval(fetchBadge, 2 * 60 * 1000);

  // cleanup เมื่อ component unmount
  return () => clearInterval(interval);
}, [employee]); // dependency เป็น employee

  const handleClick = (link) => {
    if (!link) return;
    if (/^https?:\/\//i.test(link)) window.open(link, '_blank');
    else navigate(link);
  };

  return (
<Grid container spacing={2} direction="column">
  <Grid
    item
    xs={12}
    sx={{ mb: 1, px: 2, position: 'relative' }} // position relative for badge
  >
    <Typography variant="h2" sx={{ fontWeight: 700 ,color:'#0f3c9cff'}}>
      Hi {displayName}
    </Typography>
    <Typography variant="h5" sx={{color:'#808080ff'}}>
      Welcome to Inventory Management System
    </Typography>
  </Grid>
  <Grid item xs={12} sx={{ px: 2 ,mb:2 }}>
    <Divider sx={{ borderStyle: 'dashed', borderWidth: 1, borderColor: '#9b9999ff' }} />
  </Grid>

  {menuData.map((item, idx) => {
    const isInventoryReconfirm = (item.smd_name || item.menu_detail_name) === 'Inventory Re-confirm';
    return (
      <Grid
        item
        xs={12}
        key={item.smd_id ?? idx}
        sx={{ mb: 1, px: 2, position: 'relative' }} // position relative for badge
      >

        <Card
          onClick={() => handleClick(item.link_controller)}
          sx={{
            cursor: item.link_controller ? 'pointer' : 'default',
            width: '100%',
            height: 100,
            display: 'flex',
            alignItems: 'center',
            position: 'relative',
            overflow: 'hidden',
            elevation: 2,
            boxShadow: 'none',
 
            borderWidth: 1,
            borderColor: '#b3b0b0ff',
            background: 'linear-gradient(90deg, #1b1fe4ff 0%, #0a76cfff 100%)',
          }}
        >
          <CardContent sx={{ zIndex: 2, flex: 1 }}>
            <Typography variant="h4" sx={{ fontWeight: 800 ,color:'#ffffffff'}}>
              {item.smd_name || item.menu_detail_name || '—'}
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 500 ,color:'#ffffffff'}}>
              {item.smd_name || item.menu_detail_name || '—'}
            </Typography>
          </CardContent>

          {/* Badge for Inventory Re-confirm */}
          {isInventoryReconfirm && (
            <Box
              sx={{
                position: 'absolute',
                top: 8,
                right: 16,
                backgroundColor: 'error.main',
                color: 'white',
                borderRadius: '50%',
                width: 24,
                height: 24,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.75rem',
                fontWeight: 700,
                zIndex: 3,
              }}
            >
            {badgeCount}
            </Box>
          )}

          {/* Gradient Fade + Icon */}
          <Box
            sx={{
              position: 'absolute',
              bottom: 0,
              right: 0,
              width: '100%',
              height: '100%',
              // background: 'linear-gradient(280deg, rgba(123, 235, 255, 0.27) 0%, rgba(236, 209, 209, 0) 100%)',
              pointerEvents: 'none',
            }}
          />
          {(() => {
            // use icon filename from DB (smg_icon_name) if available
            const iconUrl = item?.smg_icon_name
              ? `assets/images/${item.smg_icon_name}`
              : null;

            if (iconUrl) {
              return (
                // circular wrapper + image
                <Box
                  sx={{
                    position: 'absolute',
                    right: 16,
                    bottom: 9,
                    width: 80,
                    height: 80,
                    borderRadius: '50%',
                    p: 0.5,
                    bgcolor: 'rgba(255,255,255,0.06)',
                    border: '2px solid rgba(255,255,255,0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                    borderStyle: 'dashed'
                  }}
                >
                  <Box
                    component="img"
                    src={iconUrl}
                    alt={item.smd_name || item.menu_detail_name || 'icon'}
                    sx={{ width: '80%', height: '80%', objectFit: 'cover' }}
                  />
                </Box>
              );
            }
  
            return (
              <Box
                component="svg"
                viewBox="0 0 64 64"
                sx={{
                  position: 'absolute',
                  right: 0,
                  bottom: -20,
                  width: 120,
                  height: 120,
                  color: '#000000ff',
                  pointerEvents: 'none',
                }}
              />
            );
          })()}
        </Card>
      </Grid>
    );
  })}
</Grid>
  );
}
