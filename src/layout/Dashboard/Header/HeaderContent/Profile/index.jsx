import PropTypes from 'prop-types';
import { useRef, useState } from 'react';
import { useNavigate } from "react-router-dom";
// material-ui
import { useTheme } from '@mui/material/styles';
import ButtonBase from '@mui/material/ButtonBase';
import CardContent from '@mui/material/CardContent';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Grid from '@mui/material/Grid';
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';

// project-imports
import ProfileTab from './ProfileTab';
import SettingTab from './SettingTab';
import Avatar from 'components/@extended/Avatar';
import IconButton from 'components/@extended/IconButton';
import Transitions from 'components/@extended/Transitions';
import MainCard from 'components/MainCard';
import InternetSpeed from 'components/InternetSpeed';
import MeetingRoomIcon from '@mui/icons-material/MeetingRoom';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
// assets
import avatar1 from 'assets/images/users/avatar-6.png';
import { Setting2, Profile, Logout } from 'iconsax-reactjs';

function TabPanel({ children, value, index, ...other }) {
  return (
    <Box
      role="tabpanel"
      hidden={value !== index}
      id={`profile-tabpanel-${index}`}
      aria-labelledby={`profile-tab-${index}`}
      {...other}
      sx={{ p: 1 }}
    >
      {value === index && children}
    </Box>
  );
}

function a11yProps(index) {
  return {
    id: `profile-tab-${index}`,
    'aria-controls': `profile-tabpanel-${index}`
  };
}

const tabStyle = {
  display: 'flex',
  flexDirection: 'row',
  justifyContent: 'center',
  alignItems: 'center',
  textTransform: 'capitalize',
  gap: 1.25
};

// ==============================|| HEADER CONTENT - PROFILE ||============================== //

export default function ProfilePage() {
  const navigate = useNavigate();
  const theme = useTheme();

  // get spg_name from session (fallback to stored user object)
  const employeeID =
  (() => {
    try {
      const u = JSON.parse(sessionStorage.getItem('user') || 'null');
      return u?.data?.user?.employeeID ?? '';
    } catch (e) {
      return '';
    }
  })() || '';
  const employeeAvatarUrl = employeeID
  ? `https://intranet.tbkk.co.th/employee_photos/${employeeID}.jpg`
  : avatar1;

// component Avatar จะใช้ fallback ถ้าโหลดรูปไม่สำเร็จ
const [avatarSrc, setAvatarSrc] = useState(employeeAvatarUrl);

const handleAvatarError = () => {
  setAvatarSrc(avatar1);
};
  const spgName =
    sessionStorage.getItem('groupName') ||
    (() => {
      try {
        const u = JSON.parse(sessionStorage.getItem('user') || 'null');
        return u?.spg_name ?? '';
      } catch (e) {
        return '';
      }
    })();

  // get display name from session (fallback to name + surname)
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

  const anchorRef = useRef(null);
  const [open, setOpen] = useState(false);
  const handleToggle = () => {
    setOpen((prevOpen) => !prevOpen);
  };

  const handleClose = (event) => {
    if (anchorRef.current && anchorRef.current.contains(event.target)) {
      return;
    }
    setOpen(false);
  };

  const [value, setValue] = useState(0);

  const handleChange = (event, newValue) => {
    setValue(newValue);
  };
  const handleLogout = () => {
    // ลบข้อมูล session / token ออกก่อน
    sessionStorage.removeItem("user");
    localStorage.removeItem("user");

    // ไปหน้า login
    navigate("/login");
  };
  return (
    
    <Box sx={{ flexShrink: 0, ml: 0.75 }}>
      <ButtonBase
        sx={(theme) => ({
          p: 0.25,
          borderRadius: 1,
          '&:hover': { bgcolor: 'secondary.lighter' },
          '&:focus-visible': {
            outline: `2px solid ${theme.palette.secondary.dark}`,
            outlineOffset: 2
          }
        })}
        aria-label="open profile"
        ref={anchorRef}
        aria-controls={open ? 'profile-grow' : undefined}
        aria-haspopup="true"
        onClick={handleToggle}
      >
        <Avatar alt="profile user" src={avatarSrc} onError={handleAvatarError} />
      </ButtonBase>

        <Tooltip title="Logout">
            <IconButton size="large" color="error" sx={{ pr: 1 }} onClick={handleLogout}>
              <ExitToAppIcon variant="Bulk" />
              
            </IconButton>
        </Tooltip>
      <Popper
        placement="bottom-end"
        open={open}
        anchorEl={anchorRef.current}
        role={undefined}
        transition
        disablePortal
        popperOptions={{ modifiers: [{ name: 'offset', options: { offset: [0, 9] } }] }}
      >
        {({ TransitionProps }) => (
          <Transitions type="grow" position="top-right" in={open} {...TransitionProps}>
            <Paper
              sx={(theme) => ({
                boxShadow: theme.customShadows.z1,
                width: 290,
                minWidth: 240,
                maxWidth: 290,
                [theme.breakpoints.down('md')]: { maxWidth: 250 },
                borderRadius: 1.5
              })}
            >
              <ClickAwayListener onClickAway={handleClose}>
                <MainCard border={false} content={false}>
                  <CardContent sx={{ px: 2.5, pt: 3 }}>
                    <Grid container sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <Grid>
                        <Stack direction="row" sx={{ gap: 1.25, alignItems: 'center' }}>
                          <Avatar alt="profile user" src={avatarSrc} onError={handleAvatarError} />
                          <Stack>
                            <Typography variant="subtitle1">{displayName || 'John Doe'}</Typography>
                            <Typography variant="body2" color="secondary">
                              {spgName || 'Human'}
                            </Typography>
                         
                          </Stack>
                          <Grid>
                            
                          </Grid>
                        </Stack>
                      </Grid>
                      <Tooltip title="Logout">
                              <IconButton size="large" color="error" sx={{ p: 1 }} onClick={handleLogout}>
                                <Logout variant="Bulk" />

                              </IconButton>
                            </Tooltip>
                    </Grid>
                  </CardContent>

                  {/* <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <Tabs variant="fullWidth" value={value} onChange={handleChange} aria-label="profile tabs">
                      <Tab sx={tabStyle} icon={<Profile size={18} style={{ marginBottom: 0 }} />} label="Profile" {...a11yProps(0)} />
                      <Tab sx={tabStyle} icon={<Setting2 size={18} style={{ marginBottom: 0 }} />} label="Setting" {...a11yProps(1)} />
                    </Tabs>
                  </Box> */}
                  <TabPanel value={value} index={0} dir={theme.direction}>
                    <ProfileTab />  
                  </TabPanel>
                  <TabPanel value={value} index={1} dir={theme.direction}>
                    <SettingTab />
                  </TabPanel>
                </MainCard>
              </ClickAwayListener>
            </Paper>
          </Transitions>
        )}
      </Popper>
    </Box>
  );
}

TabPanel.propTypes = { children: PropTypes.node, value: PropTypes.number, index: PropTypes.number, other: PropTypes.any };
