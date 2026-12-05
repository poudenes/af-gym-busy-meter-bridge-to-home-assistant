"""De dashboard-card wordt geserveerd en automatisch in de frontend geladen."""

from __future__ import annotations

from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component

from custom_components.af_drukte import CARD_PATH, CARD_URL
from custom_components.af_drukte.const import DOMAIN


async def test_card_served_and_registered(hass: HomeAssistant, hass_client) -> None:
    assert await async_setup_component(hass, DOMAIN, {})
    await hass.async_block_till_done()

    urls = hass.data[DATA_EXTRA_MODULE_URL].urls
    assert any(url.startswith(f"{CARD_URL}?v=") for url in urls)

    client = await hass_client()
    resp = await client.get(CARD_URL)
    assert resp.status == 200
    assert await resp.text() == CARD_PATH.read_text()
