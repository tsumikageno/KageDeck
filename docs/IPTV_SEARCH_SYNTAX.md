# Search syntax

[iptv-org](https://iptv-org.github.io/)

| Syntax | Description |
|--------|-------------|
| `cat` | Finds channels that have "cat" in their descriptions. |
| `cat dog` | Finds channels that have "cat" AND "dog" in their descriptions. |
| `cat,dog` | Finds channels that have "cat" OR "dog" in their descriptions. |
| `name:"Nat Geo"` | Find channels that have "Nat Geo" in the name. |
| `name:cat -owner:dog` | Finds channels that have "cat" in their name, except for those whose owners include "dog". |
| `alt_name:חינוכית` | Finds channels whose alternative name contains "חינוכית". |
| `network:ABC` | Finds all channels operated by the ABC Network. |
| `owner:/^$/` | Finds channels that have no owner listed. |
| `country:GY` | Finds all channels that are broadcast from Guyana. |
| `broadcast_area:c/CV` | Finds channels that are broadcast in Cape Verde. |
| `timezone:Asia/Kabul` | Find channels that are broadcast in the time zone Asia/Kabul. |
| `language:fra` | Find channels that are broadcast in French. |
| `category:news` | Finds all the news channels. |
| `format:1080p` | Find channels that are broadcast in 1080p. |
| `website:/./` | Finds channels that have a link to the official website. |
| `is_nsfw:true` | Finds channels marked as NSFW. |
| `is_closed:true` | Finds channels that have been closed. |
| `is_blocked:true` | Finds channels that have been added to our blocklist due to the claim of the copyright holder. |
| `feeds:>1` | Finds channels with more than 1 feed. |
| `logos:0` | Finds channels that do not have a logo. |
| `streams:<2` | Finds channels with less than 2 streams. |
| `guides:>0` | Finds channels that have guides. |
