# Hornet Park — CSC 131 browser application

## Run it

1. Extract the entire ZIP folder.
2. Double-click `index.html` to open it in a modern browser.
3. Add your classes, or select **Try a demo schedule**.
4. Choose a day to see ranked parking areas, then choose a parking area's route.

No installation, API key, backend, or internet connection is needed for the
planner. The external official campus-map link requires internet access.
Keep all HTML/CSS/JavaScript files in the same folder. Open the extracted HTML
file, not an HTML file still inside the ZIP viewer.

Browser storage availability and behavior can vary when opening local files.
The app reports storage failures; use **Export schedule** for a portable backup.
Schedules are local to a browser and do not sync across devices. Clearing browser
data may remove them. Import restores an exported JSON schedule.

## Included features

- Add, edit, and delete class meetings for any day of the week.
- Prevent invalid times and overlapping classes on the same day.
- Automatically save a weekly schedule in browser localStorage when available.
- Export and import schedules with validation before replacement.
- Rank all connected sample parking areas by the two parking-related walks.
- Show the chosen outbound or return route on an illustrative walking network.
- Handle days without classes, one-class days, tied rankings, disconnected routes,
  malformed imports, and unavailable local storage.
- Responsive layout and keyboard-accessible forms and controls.

For a course meeting on multiple days, add a separate meeting for each day.
Overnight class meetings are not supported. The schedule limit is 200 meetings.

## IMPORTANT: the map and distances are sample data

This is a functional software prototype, not a validated campus navigation tool.
All drawing coordinates, edges, and distances in `campus-data.js` are invented
for demonstrating the algorithm. They do not represent measured Sacramento State
paths, entrances, geographic locations, or accessibility. The diagram is clearly
marked as a schematic. Building and parking-structure names are used as labels
from official campus maps; no real course room assignments are implied by the
demo schedule.

The app does not check parking eligibility, permit type, closures, availability,
traffic, or accessible route requirements. It recommends a parking area, not an
individual available space. These are future features requiring their own data.

Name reference: [Sacramento State campus parking map](https://www.csus.edu/experience/visit/_internal/_documents/directions-parking-lot-map.pdf).
Current campus information: [Official campus map](https://www.csus.edu/campusmap/).

## Recommendation algorithm

1. Sort the selected day's meetings by start time. Overlaps are rejected.
2. For each parking area, run Dijkstra's shortest-path algorithm from parking to
   the first class and from the last class back to parking.
3. Exclude a parking area if either route has no connected path.
4. Add the two walking distances and sort ascending; equal distances share a rank.

`score = distance(parking, firstClass) + distance(lastClass, parking)`

Walking between classes is constant across parking choices when a student parks
once per day, so it does not affect ranking. A one-class day includes both the
walk to that building and the return walk. Walking speed and estimated minutes
are intentionally not part of this distance-based version.

## Files and relationship to the UML

| File | Purpose |
| --- | --- |
| `index.html` | Application screen and accessible controls |
| `styles.css` | Responsive styling |
| `core.js` | `Building`, `ParkingArea`, `ClassSession`, `Schedule`, `WalkingRouteService`, `ParkingRecommendation`, `ParkingPlanner` |
| `campus-data.js` | Replaceable demonstration building/parking/path dataset |
| `app.js` | Screen events, rendering, schedule persistence, import/export |
| `tests/core.test.cjs` | Business-logic tests using Node's built-in test runner |

The UML's coordinates are represented here as schematic `x/y`, not geographic
latitude/longitude. `ClassSession` refers to its building by `buildingId`;
`Schedule` owns its class sessions. `ParkingUI` from the sequence diagram is
implemented by `index.html` and the screen controller in `app.js`.

Classic script tags (not ES modules) allow opening the app directly through a
`file:` URL, without a web server or fetch requests. All data stays in the browser.
The application has no third-party frontend dependencies.

## Replace the sample data

Edit `campus-data.js`. Each building and parking area needs a stable unique ID,
a display name, and schematic coordinates. Add junction nodes for actual path
intersections. Each edge is `[fromId, toId, walkingMeters]`, with a positive
distance. The route service treats all edges as bidirectional.

Collect and verify pedestrian routes, building entrances, walking distances, and
which parking areas are eligible before using the app to make campus decisions.
Straight-line distance is not sufficient where paths or entrances differ.
Changing existing building IDs can make older schedule imports incompatible.

For additional course locations, add `Building` entries and connect them to the
graph. To represent restricted or one-way paths, extend the edge format and route
service rather than assuming every connection is suitable for every student.

## Testing

The app itself does not require Node. If Node is installed, run:

```sh
node --test tests/core.test.cjs
```

Manual demo: load a sample schedule, compare recommendations, toggle both route
directions, edit the first/last building, select a day without classes, export a
schedule, delete a class, and import the exported copy.

Validation performed: all six automated logic tests passed; JavaScript syntax,
HTML asset references, and every sample parking-to-building connection were
checked. A browser smoke test could not run because the execution environment
blocked Chromium startup, so visual layout and browser interactions still need
the manual checks above. Check both a desktop-sized window and a narrow phone
window. The demo Monday should rank Structure 3 first (890 m total), followed by
Structure 2 (1,090 m) and Structure 1 (1,220 m), using sample distances.

## Sharing

Share the ZIP for a local demonstration. To provide a website link later, upload
the five frontend files to static hosting, keeping their relative paths intact.
No backend is required for this version. Hosting under a stable web origin also
provides more consistent browser storage behavior than local file URLs.
