# Pi-hole Data Measurement Tools

![Screenshot from an interactive network graph of DNS queries.](https://hosting.photobucket.com/bbcfb0d4-be20-44a0-94dc-65bff8947cf2/14604989-fd2d-456d-a3ec-76e8798ed294.png)

Suite of Python and frontend visualization tools for transforming exported Pi-hole DNS query logs into analyses of network activity, traffic patterns, domain behavior, client behavior and DNS metadata.

## Application Overview

Organized as a suite of 10 independent subprojects, each focused on measuring, transforming or visualizing a different aspect of DNS activity from a shared `.csv` file. Every tool reads the same exported Pi-hole query log from the `data` directory, allowing a single export to be examined from numerous angles. Including domain activity, client behavior, reply times, query types and other DNS metadata. Each subproject is self-contained, wherein a Python script transforms Pi-hole data into a summarized dataset and a frontend renders results as an interactive D3 visualization.

Together, the tools turn a plain database export into a practical window on what is happening across a local network. Along the way, the project encourages hands-on experience with local network data, CSV processing, Python automation, web-based visualization and frontend experimentation. As each subproject stands alone, any one of them can be run, modified or extended without touching the others.

## Basic Setup Instructions

Below are the required software programs and steps for setting up and launching applications with this repo on a Linux machine.

### Programs Needed

- [Git](https://git-scm.com/downloads)

- [Python](https://www.python.org/downloads/)

### Steps

1. Install the above programs

2. Open a terminal

3. Clone this repository: `git clone git@github.com:devbret/pihole-data-measurement-tools.git`

4. Navigate to the repo's directory: `cd pihole-data-measurement-tools`

5. Download your Pi-hole DNS data using the instructions below

6. Choose a subdirectory for processing and visualizing your DNS data, then navigate into it: `cd <tool-directory>`

7. Create a virtual environment for that tool: `python3 -m venv venv`

8. Activate the tool's virtual environment: `source venv/bin/activate`

9. Install the tool's dependencies: `pip install -r requirements.txt`

10. When finished, exit the virtual environment: `deactivate`

#### Further Clarification

Each subdirectory is its own Python environment with its own `requirements.txt` file, while every tool reads the same export from the shared `data` directory. Inside a subdirectory, `app.py` and `main.js` are the entry points, with their supporting modules kept in the `processing` and `js` folders.

Once a tool's environment is set up, run `python app.py` from its subdirectory to process the shared dataset, start a simple web server from the same folder with `python3 -m http.server` and open `http://localhost:8000` in your browser to view the visualization. The frontends load their JavaScript as ES modules, so they must be viewed through this web server rather than opened directly as files.

## Downloading Pi-hole Data

These instructions have been improved to handle possible errors and enhance readability:

1. **Access Pi-hole Admin Interface:**

First, ensure you can access the Pi-hole admin interface. This is usually accessed via `http://<your-pi's-ip-address>/admin` from a browser within the same local area network.

2. **Use The Web Interface:**

Go to the "Query Log" section. Here, you can see recent queries, but for a complete download, you'll need to access the underlying data directly from the database.

3. **Access The Pi-hole Terminal:**

SSH into your Raspberry Pi by using a command like `ssh username@<your-pi's-ip-address>` from a terminal on your computer. Make sure to replace <your-pi's-ip-address> with the actual IP address of your Raspberry Pi.

4. **Export DNS Queries:**

You then can interact with the database and export your DNS queries, for example, by running this command:

> sudo sqlite3 /etc/pihole/pihole-FTL.db -header -csv "SELECT \* FROM queries;" > /home/username/my_dns_queries.csv

This command sets up the output with headers, changes the mode to CSV for easy data handling, outputs the result to a file named "my_dns_queries.csv" and selects all records from the queries table.

5. **Retrieve The Exported File:**

After exporting you can use scp (secure copy) to transfer this file to your local machine. For example, you could run this command in a new terminal:

> scp username@<your-pi's-ip-address>:/path/to/my_dns_queries.csv /local/destination

If you are having trouble transferring your DNS queries CSV file, it might be helpful to run the following command on the Raspberry Pi to ensure you have the correct permissions:

> chmod 644 /home/username/my_dns_queries.csv

6. **Analyze The Data:**

To use any of the tools in this repo, you will need to ensure the transferred `my_dns_queries.csv` file is in the `data` directory.

## Long-Term Development Goals

Below are development goals to help map progress over time for this project:

1. Complete a `README.md` file for each subdirectory

2. Modernize or revamp the frontend `index.html` UI files for each program

3. Create a cleaner folder structure for the whole repo

4. Consolidate dependency management so a single virtual environment reliably serves every subproject

5. List all 10 tools with a description and screenshot of each in this `README.md` file

In practice, these development goals mean giving each tool its own `README.md` file and an entry in this one, refreshing every frontend UI and reorganizing the repo so a cleaner folder layout and a single virtual environment serve all 10 subprojects.

## Other Considerations

Below you will find information not covered in the installation and use sections above. Including the abilities this repo is intended to demonstrate. As well as an overview of the license this code is made available with. And a way to contact the maintainer with questions, suggestions and collaboration opportunities.

### Abilities Demonstrated

This project repo is intended to demonstrate an ability to do the following:

- Transform raw, exported Pi-hole data into a set of focused, interactive D3 visualizations for exploration in a browser

- Reveal traffic patterns over time through hourly summaries, client counts and heatmaps

- Analyze domain behavior by mapping subdomain hierarchies and tallying which top-level domains are blocked most often

- Measure DNS performance by charting the distribution of reply times and identifying the slowest domains

- Profile individual devices on the network by attributing queries to specific clients

### License Information

This repository is distributed under the MIT License. You are free to use, copy, modify, merge, publish, distribute, sublicense and sell copies of this software, including as part of proprietary or commercial work. The single condition is the copyright and permission notices contained in the LICENSE file must be included with any copy or substantial portion of the software that you redistribute. The software is provided "as is", without warranty of any kind, and the copyright holder is not liable for any claim or damages arising from its use.

If you have any questions or would like to collaborate, please reach out either on GitHub or via [my website](https://bretbernhoft.com/).
