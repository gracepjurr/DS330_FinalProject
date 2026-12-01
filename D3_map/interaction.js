var map = L.map('map').setView({lat: -33.8699, lon: 151.2093}, 13); // Set the initial view of the map centered on Sydney, Australia with a zoom level of 13

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap contributors</a>'
}).addTo(map);

L.control.scale({imperial: true, metric: true}).addTo(map);

// Set up initial marker for the center of Penn State University (this marker will remain green)
//var marker = L.marker([40.798214, -77.859909], {icon: greenIcon});
//marker.addTo(map);

// Add a popup to the marker (this will remain the same for the center of Penn State University)
//marker.bindPopup('A popup appears when you click the marker'); 

// Define a function to determine the color of the marker based on the injury type of the victim.
function InjuryColor(Victim_injury) {
    if (Victim_injury.includes("fatal")) {
        return blackIcon;
    } else if (Victim_injury.includes("uninjured")) {
        return greenIcon;
    } else if (Victim_injury.includes("injured")) {
        return redIcon;
    } else { // check any missing data
        return greyIcon;
    }
}

// Load the CSV data and create markers for each reported crime
d3.csv("sharkData.csv", function(data) {
    for (var j = 0; j < data.length; j++){

        var content = "Year: " + data[j].Incident_year +
            "<br>Location: " + data[j].Location +
            "<br>Shark Type: " + data[j].Shark_name +
            "<br>Provoked Status: " + data[j].Provoked_Status +
            "<br>Victim Activity: " + data[j].Victim_activity;

        var marker = L.marker([parseFloat(data[j].Latitude), parseFloat(data[j].Longitude)], // adds marker at location
            {icon: InjuryColor(data[j].Victim_injury)}); // sets the color of the marker based on the injury type
        marker.addTo(map);
        marker.bindPopup(content + " (" + data[j].Location + ")"); // adds a popup to the marker with the content and location of the reported crime
    }
});
