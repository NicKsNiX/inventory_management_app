import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import { useNavigate } from 'react-router-dom';
import { Link as RouterLink } from 'react-router-dom';

// material-ui
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import InputLabel from '@mui/material/InputLabel';
import Link from '@mui/material/Link';
import OutlinedInput from '@mui/material/OutlinedInput';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Swal from 'sweetalert2';
// third-party
import * as Yup from 'yup';
import { Formik } from 'formik';

// project-imports
import AnimateButton from 'components/@extended/AnimateButton';
import IconButton from 'components/@extended/IconButton';
import platform from 'platform';
import { API_BASE_URL } from '../../../config';
// assets
import { Eye, EyeSlash } from 'iconsax-reactjs';
// ============================|| JWT - LOGIN ||============================ //

export default function AuthLogin() {
  const os = platform.os.family; // เช่น 'Windows', 'Android', 'iOS'
  const version = platform.os.version; // เช่น '10', '11', '12.1'
  console.log('OS:', os, 'Version:', version);

  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();


  const handleClickShowPassword = () => {
    setShowPassword(!showPassword);
  };

  const handleMouseDownPassword = (event) => {
    event.preventDefault();
  };

  const handleSubmit = async (values) => {
  try {
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: values.username, password: values.password }),
    });

    const ct = response.headers.get("content-type") || "";
    const data = ct.includes("application/json") ? await response.json() : await response.text();
    console.log("Response data:", data);
    if (response.ok) {
      console.log("Login successful", data);
      if (data?.sa_status_flg === 0 || data?.sa_status_flg === '0') {
        Swal.fire({
          icon: 'error',
          title: 'No Permission',
          text: 'บัญชีนี้ไม่มีสิทธิ์เข้าใช้งานระบบ'
        });
        return; // stop further processing
      }
      // store whole response for reference
      sessionStorage.setItem("user", JSON.stringify(data));

      // store spg_id in sessionStorage (as requested)
      if (data?.sa_permission_app !== undefined && data?.sa_permission_app !== null && data?.spg_name !== undefined && data?.spg_name !== null) {
        sessionStorage.setItem("group", String(data.sa_permission_app ));
        sessionStorage.setItem("groupName", String(data.spg_name));
      }

      // store credentials object (contains base64 password) if present
      if (data?.credentials) {
        sessionStorage.setItem("credentials", JSON.stringify(data.credentials));
      }

      const params = {
        ...data.data?.user,
        ...data.credentials
      };
      const queryParams = new URLSearchParams(params).toString();
 
   
        navigate("/inventory");
      
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Login failed',
        text:  "Username or password is incorrect."
      });
    }
  } catch (error) {
    Swal.fire({
        icon: 'error',
        title: 'Login failed',
        text:  "Username or password is incorrect2."
      });
  }
};

  useEffect(() => {
    const isLineBrowser = /Line/i.test(navigator.userAgent);
    if (isLineBrowser) {
      Swal.fire({
        icon: 'warning',
        title: 'ไม่รองรับใน LINE',
        html: `
          กรุณาเปิดลิงก์นี้ใน <b>Safari</b> หรือ <b>Chrome</b> เพื่อใช้งานระบบ<br><br>
          <input id="copy-link-input" value="${window.location.href}" readonly style="width:90%;padding:8px;border-radius:4px;border:1px solid #ccc;margin-bottom:8px;text-align:center;" />
          <br>
          <button id="copy-link-btn" style="padding:8px 16px;background:#1976d2;color:#fff;border:none;border-radius:4px;cursor:pointer;">คัดลอกลิงก์นี้</button>
        `,
        showConfirmButton: false,
        allowOutsideClick: false,
        allowEscapeKey: false,
        didOpen: () => {
          const btn = document.getElementById('copy-link-btn');
          const input = document.getElementById('copy-link-input');
          if (btn && input) {
            btn.onclick = () => {
              input.select();
              document.execCommand('copy');
              btn.innerText = 'คัดลอกแล้ว!';
              setTimeout(() => {
                btn.innerText = 'คัดลอกลิงก์นี้';
              }, 1500);
            };
          }
        }
      });
    }
  }, []);

  return (
    <>
      <Formik
        initialValues={{
          username: '', 
          password: '',
          submit: null
        }}
        validationSchema={Yup.object().shape({
          username: Yup.string().max(255).required('Username is required'),
          password: Yup.string()
            .required('Password is required')
        })} 
        
        onSubmit={handleSubmit} 
      >
        {({ errors, handleBlur, handleChange, touched, values }) => (
          <form noValidate>
            <Grid container spacing={3}>
              <Box sx={{ textAlign: 'center', width: '100%' }}>
                            <Typography
                              variant="body2"
                              component="div"
                              sx={{ fontSize: '20px', fontWeight: 700, color: '#1d69ccff', lineHeight: 1.2 }}
                            >
                              Login with your AD employee
                            </Typography>
                          
                          </Box>
              <Grid size={12}>
                <Stack sx={{ gap: 1 }}>
                  <InputLabel htmlFor="username-login">AD Employee</InputLabel>
                  <OutlinedInput
                    id="username-login"
                    type="text"
                    value={values.username}
                    name="username"
                    onBlur={handleBlur}
                    onChange={handleChange}
                    placeholder="Enter Username"
                    fullWidth
                    error={Boolean(touched.username && errors.username)}
                  />
                </Stack>
              </Grid>
              <Grid size={12}>
                <Stack sx={{ gap: 1 }}>
                  <InputLabel htmlFor="password-login">AD Password</InputLabel>
                  <OutlinedInput
                    fullWidth
                    error={Boolean(touched.password && errors.password)}
                    id="password-login"
                    type={showPassword ? 'text' : 'password'}
                    value={values.password}
                    name="password"
                    onBlur={handleBlur}
                    onChange={handleChange}
                    endAdornment={
                      <InputAdornment position="end">
                        <IconButton
                          aria-label="toggle password visibility"
                          onClick={handleClickShowPassword}
                          onMouseDown={handleMouseDownPassword}
                          edge="end"
                          color="secondary"
                        >
                          {showPassword ? <Eye /> : <EyeSlash />}
                        </IconButton>
                      </InputAdornment>
                    }
                    placeholder="Enter password"
                  />
                </Stack>
              </Grid>

              <Grid size={12}>
                <AnimateButton>
        
                  <Button fullWidth size="large" type="button" variant="contained" color="primary" onClick={() => handleSubmit(values)}>
                    Login
                  </Button>
                </AnimateButton>
              </Grid>
            </Grid>
          </form>
        )}
      </Formik>

    </>
  );
}

AuthLogin.propTypes = { forgot: PropTypes.string };
