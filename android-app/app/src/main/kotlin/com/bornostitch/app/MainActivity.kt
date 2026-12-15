package com.bornostitch.app

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Message
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView

private const val SITE_URL = "https://bornostitch.vercel.app"
private const val SITE_HOST = "bornostitch.vercel.app"
private val Cream = Color(0xFFF7F4EE)
private val Ink = Color(0xFF111111)
private val Plum = Color(0xFF3B1F4B)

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
  var progress by remember { mutableIntStateOf(0) }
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
        WebView(context).apply {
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

            override fun onPageFinished(view: WebView, url: String?) {
              canGoBack = view.canGoBack()
            }

            override fun onReceivedError(
              view: WebView,
              request: WebResourceRequest,
              error: WebResourceError,
            ) {
              if (request.isForMainFrame) hasError = true
            }
          }

          webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
              progress = newProgress
            }

            // Forward window.open(..., "_blank") such as WhatsApp checkout links to the system handler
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
          webViewRef = this
        }
      },
    )

    if (progress in 1..99) {
      LinearProgressIndicator(
        progress = { progress / 100f },
        modifier = Modifier.fillMaxWidth(),
        color = Plum,
        trackColor = Cream,
      )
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
