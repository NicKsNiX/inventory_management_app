import { useMemo } from 'react';
import { alpha } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import { useNavigate, useLocation } from 'react-router-dom';

import AppBarStyled from './AppBarStyled';
import HeaderContent from './HeaderContent';
import IconButton from 'components/@extended/IconButton';

import { DRAWER_WIDTH, MINI_DRAWER_WIDTH } from 'config';

// icons
import { ArrowLeft2, Home3 } from 'iconsax-reactjs';
import { color } from 'framer-motion';

export default function Header() {
  const downLG = useMediaQuery((theme) => theme.breakpoints.down('lg'));
  const navigate = useNavigate();
  const location = useLocation();

  // helper ลบ slash ท้าย + แปลงเป็น lower-case
  const normalize = (p) =>
    p.endsWith('/') && p !== '/' ? p.slice(0, -1).toLowerCase() : p.toLowerCase();

  const currentPath = normalize(location.pathname);

  // ✅ หน้า inventory root
  const isInventoryRoot =
    currentPath === '/inventory_management_app/inventory' ||
    currentPath === '/inventory';

  const headerContent = useMemo(() => <HeaderContent />, []);

  const handleClick = () => {
    if (isInventoryRoot) return; // inventory → ไม่ทำอะไร
    navigate(-1); // อื่นๆ → back
  };

  const mainHeader = (
    <Toolbar sx={{ px: { xs: 2, sm: 2.5, md: 4.5, lg: 8 } }}>
      <IconButton
        aria-label={isInventoryRoot ? 'home' : 'go back'}
        onClick={handleClick}
        edge="start"
        color="secondary"
        variant="light"
        size="large"
        bled={isInventoryRoot}
        sx={{
          color: 'secondary.main',
          bgcolor: 'secondary.200',
          ml: { xs: 0, lg: -2 },
          p: 1,
          ...(isInventoryRoot && {color: 'error', opacity: 0.8, cursor: 'default',paddingLeft: 7 })
        }}
      >
        {isInventoryRoot ? (
          <img
            src="assets/images/12345.png"
            alt="home"
            style={{ height: 73, display: 'block' }}
          />
        ) : (
          <ArrowLeft2 />
        )}
      </IconButton>
      {headerContent}
    </Toolbar>
  );

  const appBar = {
    position: 'fixed',
    elevation: 0,
    sx: (theme) => ({
      bgcolor: alpha(theme.palette.background.default, 0.8),
      backdropFilter: 'blur(8px)',
      zIndex: 1200,
      width: {
        xs: '100%',
        lg: `calc(100% - ${DRAWER_WIDTH}px)` // ไม่ต้องสน drawerOpen แล้ว
      }
    })
  };

  return (
    <>
      {!downLG ? (
        <AppBarStyled open={false} {...appBar}>
          {mainHeader}
        </AppBarStyled>
      ) : (
        <AppBar {...appBar}>{mainHeader}</AppBar>
      )}
    </>
  );
}
