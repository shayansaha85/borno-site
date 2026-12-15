package com.bornostitch.app

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.os.Message
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

private const val SITE_URL = "https://bornostitch.vercel.app"
private const val SITE_HOST = "bornostitch.vercel.app"
private val Cream = Color(0xFFF7F4EE)
private val Paper = Color(0xFFFAF8F4)
private val Ink = Color(0xFF111111)
private val Plum = Color(0xFF3B1F4B)
private val Sand = Color(0xFFD8C7A6)

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent { BornoBrowserScreen() }
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun BornoBrowserScreen() {
  var isLoading by remember { mutableStateOf(true) }
  var hasError by remember { mutableStateOf(false) }
  var canGoBack by remember { mutableStateOf(false) }
  var webViewRef by remember { mutableStateOf<WebView?>(null) }

  BackHandler(enabled = canGoBack) {
    webViewRef?.goBack()
  }

  fun openExternal(webView: WebView, uri: Uri) {
    runCatching {
      webView.context.startActivity(Intent(Intent.ACTION_VIEW, uri))
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(Cream)
      .systemBarsPadding(),
  ) {
    AndroidView(
      modifier = Modifier.fillMaxSize(),
      factory = { context ->
        SwipeRefreshLayout(context).apply {
          setColorSchemeColors(0xFF3B1F4B.toInt())
          setProgressBackgroundColorSchemeColor(0xFFFAF8F4.toInt())

          val wv = WebView(context).apply {
            setBackgroundColor(0xFFF7F4EE.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.setSupportMultipleWindows(true)

            webViewClient = object : WebViewClient() {
              override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                if (uri.scheme in listOf("http", "https") && uri.host == SITE_HOST) {
                  return false
                }
                openExternal(view, uri)
                return true
              }

              override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                isLoading = true
                hasError = false
              }

              override fun onPageFinished(view: WebView, url: String?) {
                isLoading = false
                isRefreshing = false
                canGoBack = view.canGoBack()
              }

              override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: WebResourceError,
              ) {
                if (request.isForMainFrame) {
                  isLoading = false
                  isRefreshing = false
                  hasError = true
                }
              }
            }

            webChromeClient = object : WebChromeClient() {
              override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (newProgress >= 100) {
                  isLoading = false
                  isRefreshing = false
                }
              }

              // Forward window.open(..., "_blank") such as Call / WhatsApp checkout links to the system handler
              override fun onCreateWindow(
                view: WebView,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message,
              ): Boolean {
                val temp = WebView(view.context)
                temp.webViewClient = object : WebViewClient() {
                  override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
                    val uri = req.url
                    if (uri.scheme in listOf("http", "https") && uri.host == SITE_HOST) {
                      view.loadUrl(uri.toString())
                    } else {
                      openExternal(view, uri)
                    }
                    temp.destroy()
                    return true
                  }
                }
                (resultMsg.obj as WebView.WebViewTransport).webView = temp
                resultMsg.sendToTarget()
                return true
              }
            }

            loadUrl(SITE_URL)
          }

          setOnChildScrollUpCallback { _, _ -> wv.canScrollVertically(-1) }
          setOnRefreshListener {
            hasError = false
            isLoading = true
            isRefreshing = false
            wv.reload()
          }
          addView(
            wv,
            ViewGroup.LayoutParams(
              ViewGroup.LayoutParams.MATCH_PARENT,
              ViewGroup.LayoutParams.MATCH_PARENT,
            ),
          )
          webViewRef = wv
        }
      },
    )

    AnimatedVisibility(
      visible = isLoading && !hasError,
      enter = fadeIn(tween(150)),
      exit = fadeOut(tween(300)),
    ) {
      LogoLoader()
    }

    if (hasError) {
      Column(
        modifier = Modifier
          .fillMaxSize()
          .background(Cream)
          .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
      ) {
        Text("Unable to load Borno & Stitch", color = Ink)
        Button(
          onClick = {
            hasError = false
            isLoading = true
            webViewRef?.reload()
          },
          modifier = Modifier.padding(top = 16.dp),
          colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Cream),
        ) {
          Text("Retry")
        }
      }
    }
  }
}

@Composable
private fun LogoLoader() {
  val transition = rememberInfiniteTransition(label = "bornoLoader")
  val rotation by transition.animateFloat(
    initialValue = 0f,
    targetValue = 360f,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 1200, easing = LinearEasing),
    ),
    label = "ringRotation",
  )
  val pulse by transition.animateFloat(
    initialValue = 0.94f,
    targetValue = 1.03f,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 850, easing = FastOutSlowInEasing),
      repeatMode = RepeatMode.Reverse,
    ),
    label = "logoPulse",
  )

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(Cream.copy(alpha = 0.95f)),
    contentAlignment = Alignment.Center,
  ) {
    Column(
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
      Box(
        modifier = Modifier.size(118.dp),
        contentAlignment = Alignment.Center,
      ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
          val stroke = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round)
          drawCircle(color = Sand.copy(alpha = 0.55f), style = stroke)
          drawArc(
            color = Plum,
            startAngle = rotation,
            sweepAngle = 105f,
            useCenter = false,
            style = stroke,
          )
        }
        Box(
          modifier = Modifier
            .size(92.dp)
            .graphicsLayer {
              scaleX = pulse
              scaleY = pulse
            }
            .clip(CircleShape)
            .background(Paper)
            .border(1.dp, Sand, CircleShape)
            .padding(14.dp),
          contentAlignment = Alignment.Center,
        ) {
          Image(
            painter = painterResource(id = R.drawable.borno_logo),
            contentDescription = "Borno & Stitch",
            modifier = Modifier
              .fillMaxSize()
              .clip(CircleShape),
          )
        }
      }
      Text(
        text = "BORNO & STITCH",
        color = Plum,
        fontSize = 11.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 3.sp,
      )
    }
  }
}
