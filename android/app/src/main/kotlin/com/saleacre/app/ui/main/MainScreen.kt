package com.saleacre.app.ui.main

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.view.ViewGroup
import android.webkit.GeolocationPermissions
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.VideoView
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.navigation3.runtime.NavKey
import com.saleacre.app.R
import com.saleacre.app.ui.theme.SaleAcreTheme
import kotlinx.coroutines.delay

private const val SALEACRE_LIVE_URL = "https://yuvrajlokhande19.github.io/Saleacre/"

@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun MainScreen(
  onItemClick: (NavKey) -> Unit,
  modifier: Modifier = Modifier,
) {
  val context = LocalContext.current
  var showSplash by remember { mutableStateOf(true) }
  var loadProgress by remember { mutableIntStateOf(0) }
  var isLoading by remember { mutableStateOf(true) }
  var hasNetworkError by remember { mutableStateOf(false) }
  var errorDescription by remember { mutableStateOf("") }
  var webViewRef by remember { mutableStateOf<WebView?>(null) }
  var pendingFileCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
  var pendingGeoOrigin by remember { mutableStateOf<String?>(null) }
  var pendingGeoCallback by remember { mutableStateOf<GeolocationPermissions.Callback?>(null) }

  val locationPermissionLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.RequestMultiplePermissions()
  ) { grants ->
    val granted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
      grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
    pendingGeoCallback?.invoke(pendingGeoOrigin, granted, false)
    pendingGeoOrigin = null
    pendingGeoCallback = null
  }

  val filePickerLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.GetContent()
  ) { uri ->
    pendingFileCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else emptyArray())
    pendingFileCallback = null
  }

  LaunchedEffect(Unit) {
    delay(2600L)
    showSplash = false
  }

  BackHandler(enabled = webViewRef?.canGoBack() == true) {
    webViewRef?.goBack()
  }

  Box(modifier = modifier.fillMaxSize()) {
    Scaffold(
      topBar = {
        TopAppBar(
          title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
              Image(
                painter = painterResource(id = R.drawable.saleacre_mark),
                contentDescription = stringResource(R.string.app_name),
                modifier = Modifier.size(30.dp)
              )
              Spacer(modifier = Modifier.width(8.dp))
              Text(
                text = stringResource(R.string.app_name),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
              )
            }
          },
          actions = { },
          colors = TopAppBarDefaults.topAppBarColors(
            containerColor = Color(0xFFF4F7F8),
            titleContentColor = Color(0xFF0F3957)
          )
        )
      }
    ) { innerPadding ->
      Box(
        modifier = Modifier
          .fillMaxSize()
          .padding(innerPadding)
          .background(Color(0xFFF7F4EE))
      ) {
        if (hasNetworkError) {
          Column(
            modifier = Modifier
              .fillMaxSize()
              .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
          ) {
            Image(
              painter = painterResource(id = R.drawable.saleacre_mark),
              contentDescription = null,
              modifier = Modifier.size(72.dp)
            )
            Spacer(modifier = Modifier.height(16.dp))
            Text(
              text = "Unable to connect to SaleAcre",
              style = MaterialTheme.typography.titleMedium,
              color = Color(0xFF1C2E28),
              fontWeight = FontWeight.Bold
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
              text = errorDescription.ifBlank { "Check your internet connection and retry." },
              style = MaterialTheme.typography.bodyMedium,
              color = Color(0xFF5A645F)
            )
            Spacer(modifier = Modifier.height(20.dp))
            Button(
              onClick = {
                hasNetworkError = false
                webViewRef?.reload()
              },
              colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFB64F27))
            ) {
              Text("Retry Connection")
            }
          }
        } else {
          AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
              WebView(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(
                  ViewGroup.LayoutParams.MATCH_PARENT,
                  ViewGroup.LayoutParams.MATCH_PARENT
                )
                settings.apply {
                  javaScriptEnabled = true
                  domStorageEnabled = true
                  databaseEnabled = true
                  setGeolocationEnabled(true)
                  allowFileAccess = false
                  cacheMode = WebSettings.LOAD_DEFAULT
                  useWideViewPort = true
                  loadWithOverviewMode = true
                  mediaPlaybackRequiresUserGesture = false
                }
                webViewClient = object : WebViewClient() {
                  override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                    isLoading = true
                  }

                  override fun onPageFinished(view: WebView?, url: String?) {
                    isLoading = false
                  }

                  override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                  ) {
                    if (request?.isForMainFrame == true) {
                      hasNetworkError = true
                      errorDescription = error?.description?.toString().orEmpty()
                      isLoading = false
                    }
                  }

                  override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                  ): Boolean {
                    val url = request?.url?.toString().orEmpty()
                    if (url.startsWith(SALEACRE_LIVE_URL) || url.contains("supabase.co")) {
                      return false
                    }
                    if (url.startsWith("https://") || url.startsWith("http://")) {
                      context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                      return true
                    }
                    return false
                  }
                }
                webChromeClient = object : WebChromeClient() {
                  override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    loadProgress = newProgress
                  }

                  override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                  ): Boolean {
                    pendingFileCallback?.onReceiveValue(emptyArray())
                    pendingFileCallback = filePathCallback
                    filePickerLauncher.launch("image/*")
                    return true
                  }

                  override fun onGeolocationPermissionsShowPrompt(
                    origin: String?,
                    callback: GeolocationPermissions.Callback?
                  ) {
                    val hasFine = ContextCompat.checkSelfPermission(
                      ctx, Manifest.permission.ACCESS_FINE_LOCATION
                    ) == PackageManager.PERMISSION_GRANTED
                    val hasCoarse = ContextCompat.checkSelfPermission(
                      ctx, Manifest.permission.ACCESS_COARSE_LOCATION
                    ) == PackageManager.PERMISSION_GRANTED
                    if (hasFine || hasCoarse) {
                      callback?.invoke(origin, true, false)
                    } else {
                      pendingGeoOrigin = origin
                      pendingGeoCallback = callback
                      locationPermissionLauncher.launch(
                        arrayOf(
                          Manifest.permission.ACCESS_FINE_LOCATION,
                          Manifest.permission.ACCESS_COARSE_LOCATION
                        )
                      )
                    }
                  }
                }
                loadUrl(SALEACRE_LIVE_URL)
                webViewRef = this
              }
            }
          )
        }

        if (isLoading && loadProgress in 1..99) {
          LinearProgressIndicator(
            progress = { loadProgress / 100f },
            modifier = Modifier
              .fillMaxWidth()
              .align(Alignment.TopCenter),
            color = Color(0xFFB64F27),
            trackColor = Color(0xFFEFE8D9)
          )
        }
      }
    }

    AnimatedVisibility(
      visible = showSplash,
      exit = fadeOut()
    ) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(Color.White),
        contentAlignment = Alignment.Center
      ) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.Center,
          modifier = Modifier.padding(24.dp)
        ) {
          AndroidView(
            modifier = Modifier
              .fillMaxWidth()
              .height(240.dp),
            factory = { ctx ->
              VideoView(ctx).apply {
                setVideoURI(Uri.parse("android.resource://${ctx.packageName}/${R.raw.saleacre_intro}"))
                setOnPreparedListener { mp ->
                  mp.isLooping = false
                  mp.setVolume(0f, 0f)
                  start()
                }
              }
            }
          )
          Spacer(modifier = Modifier.height(16.dp))
          Text(
            text = "Architectural Real Estate & Spatial Map",
            style = MaterialTheme.typography.bodyMedium,
            color = Color(0xFF5A645F)
          )
          Spacer(modifier = Modifier.height(12.dp))
          TextButton(onClick = { showSplash = false }) {
            Text("Continue", color = Color(0xFFB64F27), fontWeight = FontWeight.SemiBold)
          }
        }
      }
    }
  }
}

@Preview(showBackground = true)
@Composable
fun MainScreenPreview() {
  SaleAcreTheme {
    Box(
      modifier = Modifier
        .fillMaxSize()
        .background(Color(0xFFF7F4EE)),
      contentAlignment = Alignment.Center
    ) {
      Text("SaleAcre Android")
    }
  }
}
