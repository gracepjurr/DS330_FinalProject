// ---- CONFIG ----
var CSV_FILE = "injuryData.csv";
var LOCATION_COLUMN = "Injury_location";
var SVG_FILE = "body_diagram.svg";

var VALID_REGIONS = [
    "head", "neck", "shoulder", "arm", "hand", "chest", "abdomen",
    "pelvic-region", "thigh", "calf", "ankle", "foot", "leg",
    "torso", "buttock"
];

var noData = "#e5e5e5";

// Store the complete dataset
var injuryData = [];

// Store the SVG paths and current color/count information
var paths;
var tip;
var currentCounts;
var currentColor;

// ---- NORMALIZE INJURY LOCATIONS ----
function normalize(value) {
    let region = String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-");

    if (region === "buttock-and-back") {
        return "buttock";
    }

    return region;
}

// ---- RESOLVE REGION COUNTS ----
function resolve(el, counts) {
    let node = el;

    while (node && node.nodeType === 1) {
        const r = node.getAttribute("data-region");

        if (r && counts.has(r)) {
            return counts.get(r);
        }

        node = node.parentNode;
    }

    return null;
}

// ---- POPULATE FILTER DROPDOWNS ----
function populateFilter(filterID, columnName) {

    var select = document.getElementById(filterID);

    // Check whether dropdown exists
    if (!select) {
        console.error("Missing filter element:", filterID);
        return;
    }

    // Get unique values from the complete dataset
    var values = [...new Set(
        injuryData.map(function(d) {
            return (d[columnName] || "").trim();
        })
    )];

    // Remove empty values and sort
    values = values.filter(function(value) {
        return value !== "";
    }).sort(function(a, b) {
        return a.localeCompare(b, undefined, {
            numeric: true
        });
    });

    // Add values to dropdown
    values.forEach(function(value) {

        var option = document.createElement("option");

        option.value = value;
        option.textContent = value;

        select.appendChild(option);
    });
}
// ---- FILTER DATASET ----
function applyFilters() {

    var shark = document.getElementById("sharkFilter").value;
    var numSharks = document.getElementById("numSharksFilter").value;
    var gender = document.getElementById("genderFilter").value;
    var injury = document.getElementById("injuryFilter").value;
    var attack = document.getElementById("attackFilter").value;
    var activity = document.getElementById("activityFilter").value;
    var year = document.getElementById("yearFilter").value;

    // Filter the original dataset
    var filteredData = injuryData.filter(function(d) {

        return (
            (shark === "all" ||
                (d.Shark_common_name || "").trim() === shark) &&

            (numSharks === "all" ||
                (d.Num_sharks || "").trim() === numSharks) &&

            (gender === "all" ||
                (d.Victim_gender || "").trim() === gender) &&

            (injury === "all" ||
                (d.Victim_injury || "").trim() === injury) &&

            (attack === "all" ||
                (d.Provoked_Status || "").trim() === attack) &&

            (activity === "all" ||
                (d.Victim_activity || "").trim() === activity) &&

            (year === "all" ||
                (d.Incident_year || "").trim() === year)
        );
    });

    // Update the choropleth using filtered records
    updateChoropleth(filteredData);

    // Update record count
    document.getElementById("incidentCount").textContent =
        "Showing " + filteredData.length +
        " of " + injuryData.length + " incidents";
}

// ---- UPDATE CHOROPLETH ----
function updateChoropleth(records) {

    // Aggregate filtered records into counts per region
    var skipped = new Set();

    var counts = d3.rollup(
        records.map(function(d) {
            return normalize(d[LOCATION_COLUMN]);
        }).filter(function(r) {

            if (VALID_REGIONS.includes(r)) {
                return true;
            }

            skipped.add(r);
            return false;
        }),

        v => v.length,
        r => r
    );

    if (skipped.size) {
        console.warn(
            "Unrecognized locations skipped:",
            [...skipped]
        );
    }

    // Recalculate color scale using filtered data
    var max = d3.max(counts.values()) || 1;

    var color = d3.scaleSequential(d3.interpolateOrRd)
        .domain([0, max]);

    // Store current values for tooltip interactions
    currentCounts = counts;
    currentColor = color;

    // Update SVG path colors
    paths.style("fill", function() {

        var v = resolve(this, counts);

        return v == null ? noData : color(v);
    });

    // Update legend
    drawLegend(color, max);
}

// ---- SVG HOVER INTERACTIONS ----
function setupHover() {

    paths
        .on("mouseenter", function() {

            var region = this.getAttribute("data-region");
            var v = resolve(this, currentCounts);

            // Highlight matching body region
            paths.style("opacity", function() {

                return this.getAttribute("data-region") === region
                    ? 1
                    : 0.45;
            });

            // Display injury count
            tip.style("opacity", 1)
                .html(
                    "<b>" + (region || "Body region") +
                    "</b>: " + (v ?? 0) + " injuries"
                );
        })

        .on("mousemove", function(event) {

            tip.style("left", event.clientX + 14 + "px")
                .style("top", event.clientY + 14 + "px");
        })

        .on("mouseleave", function() {

            paths.style("opacity", 1);
            tip.style("opacity", 0);
        });
}

// ---- LEGEND ----
function drawLegend(color, max) {

    var w = 200;
    var h = 12;

    // Remove previous legend before drawing a new one
    d3.select("#legend").selectAll("*").remove();

    var s = d3.select("#legend")
        .append("svg")
        .attr("width", w + 20)
        .attr("height", 50);

    var grad = s.append("defs")
        .append("linearGradient")
        .attr("id", "legend-grad");

    d3.range(0, 1.01, 0.1).forEach(function(t) {

        grad.append("stop")
            .attr("offset", t * 100 + "%")
            .attr("stop-color", color(t * max));
    });

    s.append("rect")
        .attr("x", 5)
        .attr("width", w)
        .attr("height", h)
        .attr("fill", "url(#legend-grad)");

    s.append("g")
        .attr("transform", `translate(5,${h})`)
        .call(
            d3.axisBottom(
                d3.scaleLinear([0, max], [0, w])
            ).ticks(5)
        );
}

// ---- LOAD CSV AND SVG ----
Promise.all([
    d3.csv(CSV_FILE),
    d3.xml(SVG_FILE)
]).then(function([records, xml]) {

    // Store complete dataset
    injuryData = records;

    // Populate all seven filters
    populateFilter("sharkFilter", "Shark_common_name");
    populateFilter("numSharksFilter", "Num_sharks");
    populateFilter("genderFilter", "Victim_gender");
    populateFilter("injuryFilter", "Victim_injury");
    populateFilter("attackFilter", "Provoked_Status");
    populateFilter("activityFilter", "Victim_activity");
    populateFilter("yearFilter", "Incident_year");

    // Insert SVG
    d3.select("#map")
        .node()
        .appendChild(
            document.importNode(xml.documentElement, true)
        );

    // Select SVG paths
    var svg = d3.select("#map svg");

    paths = svg.selectAll("path[id]");
    tip = d3.select("#tooltip");

    // Set up hover interactions
    setupHover();

    // Display initial unfiltered visualization
    applyFilters();

}).catch(function(err) {

    console.error("Failed to load data or SVG:", err);

});

// ---- FILTER EVENT LISTENERS ----
document.getElementById("sharkFilter")
    .addEventListener("change", applyFilters);

document.getElementById("numSharksFilter")
    .addEventListener("change", applyFilters);

document.getElementById("genderFilter")
    .addEventListener("change", applyFilters);

document.getElementById("injuryFilter")
    .addEventListener("change", applyFilters);

document.getElementById("attackFilter")
    .addEventListener("change", applyFilters);

document.getElementById("activityFilter")
    .addEventListener("change", applyFilters);

document.getElementById("yearFilter")
    .addEventListener("change", applyFilters);

// ---- RESET FILTERS ----
document.getElementById("resetFilters")
    .addEventListener("click", function() {

        document.querySelectorAll(".filter-panel select")
            .forEach(function(select) {

                select.selectedIndex = 0;
            });

        applyFilters();
    });
