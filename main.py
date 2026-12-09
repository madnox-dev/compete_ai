import streamlit as st

from compete_ai.oxylabs_client import ALLOWED_DOMAINS
from compete_ai.services import run_full_analysis


def header():
    st.title("Amazon Competitor Analysis")
    st.caption("Lightweight Streamlit fallback UI — enter an ASIN to scrape product, competitors, and Gemini insights")


def get_user_inputs():
    asin = st.text_input("ASIN", placeholder="B0CXSE23DW")
    geo = st.text_input("Zip/Postal Code", placeholder="600069")
    domain = st.selectbox("Domain", list(ALLOWED_DOMAINS))
    force_refresh = st.checkbox("Force live refresh", value=False)
    return asin.strip(), geo.strip(), domain.strip(), force_refresh


def main():
    st.set_page_config(page_title="Amazon Comp Analysis", page_icon="💻")
    header()
    asin, geo, domain, force_refresh = get_user_inputs()

    if st.button("Analyze Product") and asin:
        progress_bar = st.progress(0)
        status_text = st.empty()

        def on_progress(_step: str, message: str, progress: float) -> None:
            progress_bar.progress(int(progress * 100))
            status_text.write(message)

        try:
            bundle = run_full_analysis(
                asin=asin,
                domain=domain,
                geo_location=geo,
                force_refresh=force_refresh,
                on_progress=on_progress,
            )
            st.success("Analysis complete" + (" (from cache)" if bundle.get("cached") else ""))

            st.subheader("Target Product")
            st.json(bundle["product"])

            st.subheader(f"Competitors ({len(bundle['competitors'])})")
            st.json(bundle["competitors"])

            analysis = bundle.get("analysis") or {}
            if analysis.get("formatted_text"):
                st.subheader("AI Competitive Analysis")
                st.text(analysis["formatted_text"])
        except Exception as exc:
            st.error(f"Error analyzing product: {exc}")


if __name__ == "__main__":
    main()
