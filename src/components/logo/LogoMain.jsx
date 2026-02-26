// material-ui
import { useTheme } from '@mui/material/styles';

// ==============================|| LOGO IMAGE ||============================== //

export default function LogoMain() {
  const theme = useTheme();

  return (
    <>
      <img
        src={theme.palette.mode === 'dark' ? 'assets/images/IMS.png' : 'assets/images/IMS.png'}
        alt="logo"
        width="200"
      />
    </>
  );
}
