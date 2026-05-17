"""
Feature engineering for YouTube channels.
Produces a flat dict of numeric features ready for ML.
"""
import re
import math
import datetime
import numpy as np

try:
    from textblob import TextBlob
    HAS_TEXTBLOB = True
except ImportError:
    HAS_TEXTBLOB = False

# ── clickbait patterns ────────────────────────────────────────────────────────
CLICKBAIT_PATTERNS = [
    r"\b(shocking|unbelievable|you won\'t believe|mind.?blown)\b",
    r"\b(secret|truth|exposed|revealed|leaked)\b",
    r"\b(insane|crazy|epic|incredible|amazing)\b",
    r"\b(\d+\s*(tips|hacks|ways|tricks|secrets|reasons))\b",
    r"\b(how i|how to|why you|why i)\b",
    r"\b(i tried|i did|i made)\b",
    r"!!+",
    r"\?\?+",
    r"\b(gone wrong|gone sexual|in public)\b",
    r"[A-Z]{4,}",             # lots of caps
    r"\$[\d,]+",              # dollar amounts
    r"\(\s*(official|4k|hd|must watch|full)\s*\)",
]
CB_RE = [re.compile(p, re.IGNORECASE) for p in CLICKBAIT_PATTERNS]

POWER_WORDS = [
    "ultimate", "complete", "best", "top", "worst", "most", "least",
    "never", "always", "every", "free", "instantly", "proven", "guaranteed",
    "new", "exclusive", "limited"
]


class FeatureEngineer:
    def engineer(self, channel_data: dict) -> dict:
        """Return a flat dict of numeric features."""
        recent = channel_data.get("recent_videos", [])
        subs   = max(channel_data.get("subscribers", 1), 1)
        views  = max(channel_data.get("total_views",  1), 1)
        vcount = max(channel_data.get("video_count",  1), 1)
        age    = max(channel_data.get("age_months",   1), 0.5)

        # ── basic ratios ──────────────────────────────────────────────────────
        views_per_sub   = views / subs
        avg_views_video = views / vcount
        upload_freq     = vcount / age          # videos / month
        sub_growth_rate = self._sub_growth_rate(subs, age)
        views_per_month = views / age

        # ── engagement from recent videos ─────────────────────────────────────
        eng   = self._engagement_stats(recent)
        cb    = self._clickbait_stats(recent)
        sent  = self._sentiment_stats(recent)
        freq  = self._upload_frequency(recent)

        # ── description / keywords ────────────────────────────────────────────
        desc      = channel_data.get("description", "")
        kw        = channel_data.get("keywords", "")
        desc_len  = len(desc)
        kw_count  = len(kw.split()) if kw else 0
        has_links = int(bool(re.search(r"https?://", desc)))
        has_socials = int(bool(re.search(
            r"(instagram|twitter|tiktok|facebook|discord|patreon)", desc, re.I
        )))

        return {
            # size & growth
            "subscribers":            subs,
            "total_views":            views,
            "video_count":            vcount,
            "age_months":             age,
            "views_per_subscriber":   views_per_sub,
            "avg_views_per_video":    avg_views_video,
            "views_per_month":        views_per_month,
            "upload_frequency":       upload_freq,
            "subscriber_growth_rate": sub_growth_rate,
            "log_subscribers":        math.log1p(subs),
            "log_views":              math.log1p(views),

            # engagement
            "avg_likes_per_video":    eng["avg_likes"],
            "avg_comments_per_video": eng["avg_comments"],
            "engagement_rate":        eng["engagement_rate"],
            "comment_view_ratio":     eng["comment_view_ratio"],
            "like_view_ratio":        eng["like_view_ratio"],
            "engagement_consistency": eng["consistency"],

            # clickbait
            "clickbait_score":        cb["mean_score"],
            "max_clickbait_score":    cb["max_score"],
            "clickbait_ratio":        cb["ratio"],

            # sentiment
            "title_sentiment_score":  sent["polarity"],
            "title_subjectivity":     sent["subjectivity"],
            "avg_title_length":       sent["avg_len"],
            "power_word_ratio":       sent["power_word_ratio"],

            # upload pattern
            "upload_consistency":     freq["consistency"],
            "days_since_last_upload": freq["days_since_last"],
            "upload_streak":          freq["streak"],

            # metadata quality
            "description_length":     desc_len,
            "keyword_count":          kw_count,
            "has_links":              has_links,
            "has_social_links":       has_socials,
        }

    # ── private helpers ───────────────────────────────────────────────────────
    @staticmethod
    def _sub_growth_rate(subs: int, age_months: float) -> float:
        """Naive monthly growth rate assuming linear growth."""
        return subs / max(age_months, 1)

    def _engagement_stats(self, videos: list) -> dict:
        if not videos:
            return dict(avg_likes=0, avg_comments=0, engagement_rate=0,
                        comment_view_ratio=0, like_view_ratio=0, consistency=0)
        likes    = [v.get("likes",    0) for v in videos]
        comments = [v.get("comments", 0) for v in videos]
        views    = [max(v.get("views", 1), 1) for v in videos]
        eng_rates = [(l + c) / vw for l, c, vw in zip(likes, comments, views)]
        return {
            "avg_likes":          np.mean(likes),
            "avg_comments":       np.mean(comments),
            "engagement_rate":    np.mean(eng_rates),
            "comment_view_ratio": np.mean([c / vw for c, vw in zip(comments, views)]),
            "like_view_ratio":    np.mean([l / vw for l, vw in zip(likes, views)]),
            "consistency":        1 - (np.std(eng_rates) / (np.mean(eng_rates) + 1e-9))
        }

    def _clickbait_stats(self, videos: list) -> dict:
        if not videos:
            return dict(mean_score=0, max_score=0, ratio=0)
        scores = [self._clickbait_score(v.get("title", "")) for v in videos]
        ratio  = sum(s > 0.4 for s in scores) / len(scores)
        return dict(mean_score=float(np.mean(scores)),
                    max_score=float(np.max(scores)),
                    ratio=float(ratio))

    @staticmethod
    def _clickbait_score(title: str) -> float:
        if not title:
            return 0.0
        hits = sum(bool(p.search(title)) for p in CB_RE)
        return min(hits / len(CB_RE) * 2.5, 1.0)

    def _sentiment_stats(self, videos: list) -> dict:
        if not videos:
            return dict(polarity=0, subjectivity=0, avg_len=0, power_word_ratio=0)
        titles  = [v.get("title", "") for v in videos]
        lengths = [len(t.split()) for t in titles]
        pw_ratios = [
            sum(pw in t.lower() for pw in POWER_WORDS) / max(len(t.split()), 1)
            for t in titles
        ]
        if HAS_TEXTBLOB:
            polarities     = [TextBlob(t).sentiment.polarity     for t in titles]
            subjectivities = [TextBlob(t).sentiment.subjectivity for t in titles]
        else:
            polarities     = [0.0] * len(titles)
            subjectivities = [0.5] * len(titles)
        return dict(
            polarity=float(np.mean(polarities)),
            subjectivity=float(np.mean(subjectivities)),
            avg_len=float(np.mean(lengths)),
            power_word_ratio=float(np.mean(pw_ratios))
        )

    @staticmethod
    def _upload_frequency(videos: list) -> dict:
        if len(videos) < 2:
            return dict(consistency=0, days_since_last=999, streak=0)
        dates = []
        for v in videos:
            try:
                dt = datetime.datetime.fromisoformat(
                    v.get("published_at", "").replace("Z", "+00:00")
                )
                dates.append(dt)
            except Exception:
                pass
        if len(dates) < 2:
            return dict(consistency=0, days_since_last=999, streak=0)
        dates.sort(reverse=True)
        now           = datetime.datetime.now(datetime.timezone.utc)
        days_since    = (now - dates[0]).days
        gaps          = [(dates[i] - dates[i+1]).days for i in range(len(dates)-1)]
        mean_gap      = np.mean(gaps)
        consistency   = 1 - (np.std(gaps) / (mean_gap + 1e-9))
        consistency   = float(np.clip(consistency, 0, 1))
        # streak: consecutive uploads within 2× mean gap
        streak = 1
        for g in gaps:
            if g <= mean_gap * 2:
                streak += 1
            else:
                break
        return dict(consistency=consistency, days_since_last=days_since, streak=streak)
