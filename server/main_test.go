package main

import (
	"compress/gzip"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

var testSite = fstest.MapFS{
	"index.html":            {Data: []byte("<!doctype html><title>swcgen</title>" + strings.Repeat(" ", 2000))},
	"theme-init.js":         {Data: []byte("// theme")},
	"assets/index-abc12.js": {Data: []byte("console.log('hi');" + strings.Repeat(" ", 2000))},
	"assets/font.woff2":     {Data: []byte("wOF2")},
}

func get(t *testing.T, path string, hdr map[string]string) *http.Response {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, path, nil)
	for k, v := range hdr {
		req.Header.Set(k, v)
	}
	rec := httptest.NewRecorder()
	newHandler(testSite).ServeHTTP(rec, req)
	return rec.Result()
}

func TestIndexHeaders(t *testing.T) {
	res := get(t, "/", nil)
	if res.StatusCode != 200 {
		t.Fatalf("status %d", res.StatusCode)
	}
	for k, want := range map[string]string{
		"Content-Type":            "text/html; charset=utf-8",
		"Cache-Control":           "no-cache",
		"X-Content-Type-Options":  "nosniff",
		"Referrer-Policy":         "no-referrer",
		"Content-Security-Policy": csp,
	} {
		if got := res.Header.Get(k); got != want {
			t.Errorf("%s = %q, want %q", k, got, want)
		}
	}
	body, _ := io.ReadAll(res.Body)
	if !strings.Contains(string(body), "<title>swcgen</title>") {
		t.Errorf("unexpected body %q", body)
	}
}

func TestAssetsCachedAndTyped(t *testing.T) {
	res := get(t, "/assets/index-abc12.js", nil)
	if got := res.Header.Get("Cache-Control"); got != "public, max-age=31536000, immutable" {
		t.Errorf("Cache-Control = %q", got)
	}
	if got := res.Header.Get("Content-Type"); got != "text/javascript; charset=utf-8" {
		t.Errorf("Content-Type = %q", got)
	}
	if got := get(t, "/assets/font.woff2", nil).Header.Get("Content-Type"); got != "font/woff2" {
		t.Errorf("woff2 Content-Type = %q", got)
	}
}

func TestGzip(t *testing.T) {
	res := get(t, "/assets/index-abc12.js", map[string]string{"Accept-Encoding": "gzip, br"})
	if res.Header.Get("Content-Encoding") != "gzip" {
		t.Fatalf("not gzipped: %v", res.Header)
	}
	zr, err := gzip.NewReader(res.Body)
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(zr)
	if !strings.HasPrefix(string(body), "console.log('hi');") {
		t.Errorf("bad body %q", body[:20])
	}
	if get(t, "/assets/font.woff2", map[string]string{"Accept-Encoding": "gzip"}).Header.Get("Content-Encoding") != "" {
		t.Error("woff2 should not be gzipped")
	}
	if get(t, "/", map[string]string{"Accept-Encoding": "gzip;q=0"}).Header.Get("Content-Encoding") != "" {
		t.Error("q=0 should disable gzip")
	}
}

func TestNotFoundAndTraversal(t *testing.T) {
	for _, p := range []string{"/nope.js", "/assets/", "/assets", "/../main.go", "/assets/../../go.mod", "/%2e%2e/main.go"} {
		if res := get(t, p, nil); res.StatusCode != 404 && res.StatusCode != 400 {
			body, _ := io.ReadAll(res.Body)
			t.Errorf("%s: status %d body %q", p, res.StatusCode, body)
		}
	}
}

func TestHealthzAndMethods(t *testing.T) {
	if res := get(t, "/healthz", nil); res.StatusCode != 200 {
		t.Errorf("healthz status %d", res.StatusCode)
	}
	rec := httptest.NewRecorder()
	newHandler(testSite).ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/", nil))
	if rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("POST status %d", rec.Code)
	}
}

func TestBrowseURL(t *testing.T) {
	for in, want := range map[string]string{
		"127.0.0.1:8737":   "http://localhost:8737/",
		"0.0.0.0:8737":     "http://localhost:8737/",
		"[::]:8737":        "http://localhost:8737/",
		"192.168.1.5:8737": "http://192.168.1.5:8737/",
	} {
		if got := browseURL(in); got != want {
			t.Errorf("browseURL(%q) = %q, want %q", in, got, want)
		}
	}
}
