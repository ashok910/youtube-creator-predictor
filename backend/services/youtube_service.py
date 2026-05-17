"""YouTube Data API v3 wrapper."""
import os
import re
import datetime
from typing import Optional

try:
    from googleapiclient.discovery import build
    from googleapiclient.errors import HttpError
    HAS_GOOGLE = True
except ImportError:
    HAS_GOOGLE = False


class YouTubeService:
    def __init__(self, api_key: str = ""):
        self.api_key = api_key
        self._client = None

    def _get_client(self):
        if not self._client and self.api_key and HAS_GOOGLE:
            self._client = build("youtube", "v3", developerKey=self.api_key)
        return self._client

    # ── channel lookup ────────────────────────────────────────────────────────
    def get_channel_data(self, channel_id: str) -> dict:
        client = self._get_client()
        if not client:
            return self._demo_channel(channel_id)

        try:
            resp = client.channels().list(
                part="snippet,statistics,contentDetails,brandingSettings",
                id=channel_id
            ).execute()

            items = resp.get("items", [])
            if not items:
                # try by username
                resp = client.channels().list(
                    part="snippet,statistics,contentDetails,brandingSettings",
                    forUsername=channel_id
                ).execute()
                items = resp.get("items", [])

            if not items:
                return {"error": f"Channel '{channel_id}' not found"}

            ch  = items[0]
            snp = ch["snippet"]
            sta = ch["statistics"]

            # fetch recent videos for engagement stats
            uploads_id = ch.get("contentDetails", {}).get("relatedPlaylists", {}).get("uploads", "")
            recent = self._get_recent_videos(client, uploads_id, max_results=20)

            published = snp.get("publishedAt", "")
            age_months = self._months_since(published)

            subs  = int(sta.get("subscriberCount", 0))
            views = int(sta.get("viewCount", 0))
            vids  = int(sta.get("videoCount", 1))

            return {
                "channel_id":        ch["id"],
                "title":             snp.get("title", ""),
                "description":       snp.get("description", ""),
                "thumbnail":         snp.get("thumbnails", {}).get("high", {}).get("url", ""),
                "country":           snp.get("country", ""),
                "published_at":      published,
                "category":          snp.get("defaultLanguage", "en"),
                "subscribers":       subs,
                "total_views":       views,
                "video_count":       vids,
                "age_months":        age_months,
                "recent_videos":     recent,
                "keywords":          ch.get("brandingSettings", {}).get("channel", {}).get("keywords", "")
            }
        except HttpError as e:
            return {"error": str(e)}

    def search_channels(self, query: str, max_results: int = 12) -> list:
        client = self._get_client()
        if not client:
            return self._demo_search_results(query, max_results)

        try:
            resp = client.search().list(
                part="snippet",
                q=query,
                type="channel",
                maxResults=max_results
            ).execute()

            ids = [it["snippet"]["channelId"] for it in resp.get("items", [])]
            results = []
            for cid in ids:
                d = self.get_channel_data(cid)
                if "error" not in d:
                    results.append(d)
            return results
        except HttpError as e:
            return []

    # ── helpers ───────────────────────────────────────────────────────────────
    def _get_recent_videos(self, client, uploads_id: str, max_results: int = 20) -> list:
        if not uploads_id:
            return []
        try:
            resp = client.playlistItems().list(
                part="contentDetails",
                playlistId=uploads_id,
                maxResults=max_results
            ).execute()
            vid_ids = [it["contentDetails"]["videoId"] for it in resp.get("items", [])]
            if not vid_ids:
                return []

            vresp = client.videos().list(
                part="statistics,snippet",
                id=",".join(vid_ids)
            ).execute()

            videos = []
            for v in vresp.get("items", []):
                st = v["statistics"]
                sn = v["snippet"]
                videos.append({
                    "video_id":     v["id"],
                    "title":        sn.get("title", ""),
                    "published_at": sn.get("publishedAt", ""),
                    "views":        int(st.get("viewCount", 0)),
                    "likes":        int(st.get("likeCount", 0)),
                    "comments":     int(st.get("commentCount", 0))
                })
            return videos
        except Exception:
            return []

    @staticmethod
    def _months_since(iso_date: str) -> float:
        if not iso_date:
            return 0
        try:
            dt    = datetime.datetime.fromisoformat(iso_date.replace("Z", "+00:00"))
            now   = datetime.datetime.now(datetime.timezone.utc)
            delta = now - dt
            return round(delta.days / 30.44, 1)
        except Exception:
            return 0

    # ── demo fallbacks (no API key) ───────────────────────────────────────────
    @staticmethod
    def _demo_channel(channel_id: str) -> dict:
        import random, hashlib
        seed = int(hashlib.md5(channel_id.encode()).hexdigest()[:8], 16)
        rng  = random.Random(seed)
        subs = rng.randint(5_000, 95_000)
        vids = rng.randint(20, 400)
        recent = [
            {
                "video_id":     f"vid_{i}",
                "title":        rng.choice([
                    "HOW I Made $10K in 30 Days (SHOCKING Results)",
                    "The TRUTH About YouTube Growth in 2024",
                    "I Tried This Strategy for 90 Days...",
                    "Why Nobody Talks About This Secret",
                    "Complete Beginner's Guide to Success"
                ]),
                "published_at": f"2024-0{rng.randint(1,9)}-{rng.randint(1,28):02d}T12:00:00Z",
                "views":        rng.randint(500, 150_000),
                "likes":        rng.randint(50,  5_000),
                "comments":     rng.randint(10,  2_000)
            }
            for i in range(15)
        ]
        return {
            "channel_id":    channel_id,
            "title":         f"Channel {channel_id[:8]}",
            "description":   "A demo channel for testing the predictor.",
            "thumbnail":     f"https://picsum.photos/seed/{channel_id}/240/240",
            "country":       "US",
            "published_at":  "2022-06-15T00:00:00Z",
            "category":      "Tech",
            "subscribers":   subs,
            "total_views":   subs * rng.randint(20, 80),
            "video_count":   vids,
            "age_months":    rng.uniform(6, 36),
            "recent_videos": recent,
            "keywords":      "tutorial tips tricks how-to"
        }

    @staticmethod
    def _demo_search_results(query: str, n: int) -> list:
        import random
        rng = random.Random(hash(query) & 0xFFFFFFFF)
        cats = ["Tech", "Gaming", "Education", "Entertainment", "Lifestyle", "Music", "Sports"]
        results = []
        for i in range(n):
            subs = rng.randint(3_000, 92_000)
            results.append({
                "channel_id":    f"demo_{query[:4]}_{i}",
                "title":         f"{query.title()} Creator #{i+1}",
                "description":   f"A channel about {query} and related topics.",
                "thumbnail":     f"https://picsum.photos/seed/{query}{i}/240/240",
                "country":       rng.choice(["US", "GB", "IN", "CA", "AU"]),
                "published_at":  f"202{rng.randint(1,3)}-0{rng.randint(1,9)}-01T00:00:00Z",
                "category":      rng.choice(cats),
                "subscribers":   subs,
                "total_views":   subs * rng.randint(15, 60),
                "video_count":   rng.randint(15, 300),
                "age_months":    rng.uniform(8, 40),
                "recent_videos": [],
                "keywords":      query
            })
        return results
